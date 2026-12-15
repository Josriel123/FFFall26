const express = require("express");
const { createHash, randomBytes, scrypt, timingSafeEqual } = require("node:crypto");
const { mkdirSync } = require("node:fs");
const { dirname, join, resolve } = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const { promisify } = require("node:util");
const analyzeMatchup = require("./analysis-server");

const hashPassword = promisify(scrypt);
const { gameCatalog, players } = require("./sample-data");
const games = Object.keys(gameCatalog);
const sessionCookie = "shared_lobby_session";
const sessionDuration = 7 * 24 * 60 * 60 * 1000;
const databasePath = process.env.SQLITE_PATH === ":memory:"
    ? ":memory:"
    : resolve(process.env.SQLITE_PATH || join(__dirname, "data", "lobby.sqlite"));

if (databasePath !== ":memory:") {
    mkdirSync(dirname(databasePath), { recursive: true });
}

const database = new DatabaseSync(databasePath);
database.exec(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY,
        username TEXT NOT NULL COLLATE NOCASE UNIQUE,
        salt TEXT NOT NULL,
        password_hash BLOB NOT NULL
    ) STRICT;

    CREATE TABLE IF NOT EXISTS sessions (
        token_hash TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at INTEGER NOT NULL
    ) STRICT;

    CREATE TABLE IF NOT EXISTS player_stats (
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        game TEXT NOT NULL,
        platform TEXT NOT NULL,
        wins INTEGER NOT NULL CHECK (wins >= 0 AND wins <= matches),
        matches INTEGER NOT NULL CHECK (matches > 0),
        kills INTEGER NOT NULL CHECK (kills >= 0),
        deaths INTEGER NOT NULL CHECK (deaths >= 0),
        hoursPlayed REAL NOT NULL CHECK (hoursPlayed >= 0),
        PRIMARY KEY (user_id, game)
    ) STRICT;

    CREATE INDEX IF NOT EXISTS player_stats_by_game ON player_stats (game);
    CREATE TABLE IF NOT EXISTS friend_requests (
        sender INTEGER REFERENCES users(id),
        recipient INTEGER REFERENCES users(id),
        PRIMARY KEY(sender, recipient)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS friends (
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        player_type TEXT NOT NULL,
        player_name TEXT NOT NULL,
        PRIMARY KEY (user_id, player_type, player_name)
    ) STRICT;
`);

const addUser = database.prepare(`
    INSERT INTO users (username, salt, password_hash)
    VALUES (?, ?, ?)
    ON CONFLICT (username) DO NOTHING
`);
const findUser = database.prepare("SELECT * FROM users WHERE username = ?");
const addSession = database.prepare(`
    INSERT INTO sessions (token_hash, user_id, expires_at)
    VALUES (?, ?, ?)
`);
const findSession = database.prepare(`
    SELECT users.id, users.username FROM sessions
    JOIN users ON users.id = sessions.user_id
    WHERE sessions.token_hash = ? AND sessions.expires_at > ?
`);
const removeSession = database.prepare("DELETE FROM sessions WHERE token_hash = ?");
const clearExpiredSessions = database.prepare("DELETE FROM sessions WHERE expires_at <= ?");
const findStats = database.prepare(`
    SELECT game, platform, wins, matches, kills, deaths, hoursPlayed
    FROM player_stats WHERE user_id = ? AND game = ?
`);
const saveStats = database.prepare(`
    INSERT INTO player_stats (user_id, game, platform, wins, matches, kills, deaths, hoursPlayed)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (user_id, game) DO UPDATE SET
        platform = excluded.platform,
        wins = excluded.wins,
        matches = excluded.matches,
        kills = excluded.kills,
        deaths = excluded.deaths,
        hoursPlayed = excluded.hoursPlayed
`);
const findLeaderboard = database.prepare(`
    SELECT users.username, platform, wins, matches, kills, deaths, hoursPlayed
    FROM player_stats
    JOIN users ON users.id = player_stats.user_id
    WHERE game = ?
    ORDER BY (1.0 * wins / matches) DESC, wins DESC, users.username ASC
`);

const app = express();
app.disable("x-powered-by");
if (process.env.TRUST_PROXY === "1") {
    app.set("trust proxy", 1);
}

app.use("/api", express.json({ limit: "16kb" }));
app.use("/api", (request, response, next) => {
    response.set("Cache-Control", "no-store");
    next();
});

function cookieSettings(request) {
    return { httpOnly: true, sameSite: "lax", secure: request.secure, path: "/" };
}

function sessionTokenHash(request) {
    const cookie = request.headers.cookie || "";
    const match = cookie.match(new RegExp("(?:^|;\\s*)" + sessionCookie + "=([0-9a-f]{64})(?:;|$)"));
    return match ? createHash("sha256").update(match[1]).digest("hex") : null;
}

function sessionUser(request) {
    const tokenHash = sessionTokenHash(request);
    return tokenHash ? findSession.get(tokenHash, Date.now()) : undefined;
}

function startSession(request, response, userId) {
    const previous = sessionTokenHash(request);
    if (previous) {
        removeSession.run(previous);
    }

    const token = randomBytes(32).toString("hex");
    const now = Date.now();
    clearExpiredSessions.run(now);
    addSession.run(createHash("sha256").update(token).digest("hex"), userId, now + sessionDuration);
    response.cookie(sessionCookie, token, { ...cookieSettings(request), maxAge: sessionDuration });
}

function requireUser(request, response, next) {
    request.user = sessionUser(request);
    if (!request.user) {
        return response.status(401).json({ error: "Sign in to save game stats." });
    }
    next();
}

function readCredentials(request) {
    const { username, password } = request.body || {};
    return {
        username: typeof username === "string" ? username.trim() : "",
        password: typeof password === "string" ? password : ""
    };
}

function validUsername(username) {
    return /^[a-zA-Z0-9_-]{3,24}$/.test(username);
}

function validPassword(password) {
    return password.length >= 8 && password.length <= 128;
}

function validCount(value) {
    return Number.isInteger(value) && value >= 0 && value <= 1000000000;
}

app.get("/api/friends", requireUser, (request, response) => {
    const friends = database.prepare("SELECT player_type AS type, player_name AS name FROM friends WHERE user_id = ?").all(request.user.id);
    const incoming = database.prepare("SELECT username FROM users JOIN friend_requests ON users.id = sender WHERE recipient = ?").all(request.user.id);
    const outgoing = database.prepare("SELECT username FROM users JOIN friend_requests ON users.id = recipient WHERE sender = ?").all(request.user.id);
    response.json({ friends, incoming: incoming.map(row => row.username), outgoing: outgoing.map(row => row.username) });
});

app.put("/api/friends", requireUser, (request, response) => {
    const { type, name, added, action } = request.body || {};
    const sample = type === "sample" && players.some(player => !player.isMe && player.name === name);
    const account = type === "registered" && typeof name === "string" && findUser.get(name);
    if ((!sample && (!account || account.id === request.user.id)) || (sample && typeof added !== "boolean")) {
        return response.status(400).json({ error: "Choose another player." });
    }
    if (account) {
        const me = request.user.id;
        const other = account.id;
        const removeRequest = database.prepare("DELETE FROM friend_requests WHERE sender = ? AND recipient = ?");
        const removeFriend = database.prepare("DELETE FROM friends WHERE user_id = ? AND player_type = 'registered' AND player_name = ?");
        if (action === "send") {
            const pending = database.prepare("SELECT 1 FROM friend_requests WHERE sender = ? AND recipient = ?").get(other, me);
            const existing = database.prepare("SELECT 1 FROM friends WHERE user_id = ? AND player_type = 'registered' AND player_name = ?").get(me, account.username);
            if (pending || existing) return response.status(409).json({ error: "Check your friends list." });
            database.prepare("INSERT OR IGNORE INTO friend_requests VALUES (?, ?)").run(me, other);
        } else if (action === "cancel") {
            removeRequest.run(me, other);
        } else if (action === "decline") {
            removeRequest.run(other, me);
        } else if (action === "accept" || action === "remove") {
            database.exec("BEGIN IMMEDIATE");
            try {
                if (action === "accept") {
                    if (!removeRequest.run(other, me).changes) {
                        database.exec("ROLLBACK");
                        return response.status(409).json({ error: "This request is no longer pending." });
                    }
                    const add = database.prepare("INSERT OR IGNORE INTO friends VALUES (?, 'registered', ?)");
                    add.run(me, account.username);
                    add.run(other, request.user.username);
                } else {
                    removeFriend.run(me, account.username);
                    removeFriend.run(other, request.user.username);
                }
                database.exec("COMMIT");
            } catch (error) {
                database.exec("ROLLBACK");
                throw error;
            }
        } else {
            return response.status(400).json({ error: "Choose a friend action." });
        }
        return response.json({ action });
    }
    const sql = added ? "INSERT OR IGNORE INTO friends VALUES (?, ?, ?)" :
        "DELETE FROM friends WHERE user_id = ? AND player_type = ? AND player_name = ?";
    database.prepare(sql).run(request.user.id, type, sample ? name : account.username);
    response.json({ added });
});

app.get("/api/session", (request, response) => {
    const user = sessionUser(request);
    response.json({ user: user ? { username: user.username } : null });
});

app.post("/api/register", async (request, response) => {
    const { username, password } = readCredentials(request);
    if (!validUsername(username)) {
        return response.status(400).json({
            error: "Use 3 to 24 letters, numbers, underscores, or hyphens for your username."
        });
    }
    if (!validPassword(password)) {
        return response.status(400).json({ error: "Use a password between 8 and 128 characters." });
    }

    const salt = randomBytes(16).toString("hex");
    const passwordHash = await hashPassword(password, salt, 64);
    const created = addUser.run(username, salt, passwordHash);
    if (!created.changes) {
        return response.status(409).json({ error: "That username is already taken." });
    }

    startSession(request, response, created.lastInsertRowid);
    response.status(201).json({ user: { username } });
});

app.post("/api/login", async (request, response) => {
    const { username, password } = readCredentials(request);
    const user = validUsername(username) && validPassword(password) ? findUser.get(username) : null;
    if (!user) {
        return response.status(401).json({ error: "The username or password is incorrect." });
    }

    const passwordHash = await hashPassword(password, user.salt, 64);
    if (!timingSafeEqual(passwordHash, user.password_hash)) {
        return response.status(401).json({ error: "The username or password is incorrect." });
    }

    startSession(request, response, user.id);
    response.json({ user: { username: user.username } });
});

app.post("/api/logout", (request, response) => {
    const tokenHash = sessionTokenHash(request);
    if (tokenHash) {
        removeSession.run(tokenHash);
    }
    response.clearCookie(sessionCookie, cookieSettings(request));
    response.json({ user: null });
});

app.get("/api/leaderboard", (request, response) => {
    const game = request.query.game;
    if (!games.includes(game)) {
        return response.status(400).json({ error: "Choose a game from the list." });
    }
    response.json({ entries: findLeaderboard.all(game) });
});

app.get("/api/me/stats", requireUser, (request, response) => {
    const game = request.query.game;
    if (!games.includes(game)) {
        return response.status(400).json({ error: "Choose a game from the list." });
    }
    response.json({ stats: findStats.get(request.user.id, game) || null });
});

app.put("/api/me/stats", requireUser, (request, response) => {
    const { game, platform, wins, matches, kills, deaths, hoursPlayed } = request.body || {};
    if (!games.includes(game) || !gameCatalog[game].platforms.includes(platform)) {
        return response.status(400).json({ error: "Choose a game and platform from the lists." });
    }
    if (![wins, matches, kills, deaths].every(validCount) || matches === 0 || wins > matches) {
        return response.status(400).json({ error: "Enter whole-number stats, with at least one match and no more wins than matches." });
    }
    if (!Number.isFinite(hoursPlayed) || hoursPlayed < 0 || hoursPlayed > 1000000) {
        return response.status(400).json({ error: "Enter hours played as a number between 0 and 1,000,000." });
    }

    saveStats.run(request.user.id, game, platform, wins, matches, kills, deaths, hoursPlayed);
    response.json({ stats: { game, platform, wins, matches, kills, deaths, hoursPlayed } });
});

app.post("/api/analysis", analyzeMatchup);

app.get("/", (request, response) => response.sendFile(join(__dirname, "index.html")));

const browserFiles = [
    "index.html", "style.css", "script.js", "sample-data.js", "accounts.js",
    "analysis.js", "leaderboard.js", "leaderboard.css", "arena.webp", "arena-call-of-duty.webp"
];
for (const file of browserFiles) {
    app.get("/" + file, (request, response) => response.sendFile(join(__dirname, file)));
}
app.use("/fonts", express.static(join(__dirname, "fonts")));
app.use("/images", express.static(join(__dirname, "images")));

app.use("/api", (request, response) => {
    response.status(404).json({ error: "This request is unavailable." });
});

app.use((error, request, response, next) => {
    if (response.headersSent) {
        return next(error);
    }
    if (error.type === "entity.parse.failed") {
        return response.status(400).json({ error: "The request could not be read." });
    }
    if (error.type === "entity.too.large") {
        return response.status(413).json({ error: "The request is too large." });
    }
    console.error(error.message);
    response.status(500).json({ error: "Shared Lobby could not complete this request." });
});

if (require.main === module) {
    const host = process.env.HOST || (process.env.RENDER ? "0.0.0.0" : "127.0.0.1");
    const port = Number(process.env.PORT || 3000);
    const server = app.listen(port, host, (error) => {
        if (error) {
            console.error("Could not start Shared Lobby on port " + port + ". " + error.message);
            process.exitCode = 1;
            return;
        }
        console.log("Shared Lobby is running on port " + server.address().port);
    });
}

module.exports = app;

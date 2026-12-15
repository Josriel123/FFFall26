const board = document.getElementById("leaderboard");
const podium = document.getElementById("podium");
const boardRows = document.getElementById("leaderboard-rows");
const boardStatus = document.getElementById("leaderboard-status");
const rankSearch = document.getElementById("rank-search");
const platformFilter = document.getElementById("rank-platform");
const rankSort = document.getElementById("rank-sort");
const morePlayers = document.getElementById("more-players");
const demoTab = document.getElementById("demo-board");
const registeredTab = document.getElementById("real-board");
const myRank = document.getElementById("my-rank");
const friendsFilter = document.getElementById("friends-only");
const friendToggle = document.getElementById("friend-toggle");
const friendsLink = document.getElementById("view-friends");
const friendMessage = document.getElementById("friend-message");
let friendsOnly = false;
let friends = [];
let friendOwner = "";
let friendReady = false;
let viewedPlayer;
let incoming = [];
let outgoing = [];
const friendsStatus = document.getElementById("friends-status");

function renderFriends() {
    const count = document.getElementById("request-count");
    count.hidden = !incoming.length;
    count.textContent = incoming.length;
    document.getElementById("friends-heading").textContent = "My friends (" + friends.length + ")";
    document.getElementById("friends-info").textContent = friendOwner ? "Signed in as " + friendOwner :
        "Sample requests are saved in this browser. Sign in to exchange requests with registered players.";
    const list = document.getElementById("friend-list");
    const received = document.getElementById("incoming-list");
    const sent = document.getElementById("outgoing-list");
    list.replaceChildren();
    received.replaceChildren();
    sent.replaceChildren();
    if (!friendReady) {
        addText(list, "p", "Loading friends…", "section-context");
        return;
    }
    function addRow(parent, type, name, actions) {
        const row = addText(parent, "div", "", "friend-row");
        const link = addText(row, "a", name);
        link.href = "#player/" + type + "/" + encodeURIComponent(name) + "/" + encodeURIComponent(activeGame);
        addText(link, "small", type === "sample" ? "Sample player" : "Registered player");
        for (const action of actions) {
            const button = addText(row, "button", action, action === "Accept" ? "action primary-action" : "action");
            button.setAttribute("aria-label", action + " " + name);
            button.onclick = () => changeFriend(type, name, action.toLowerCase());
        }
    }
    for (const friend of friends) addRow(list, friend.type, friend.name, ["Remove"]);
    for (const name of incoming) addRow(received, friendOwner ? "registered" : "sample", name, ["Accept", "Decline"]);
    for (const name of outgoing) addRow(sent, "registered", name, ["Cancel"]);
    if (!friends.length) addText(list, "p", "Open a player’s profile from the leaderboard to add a friend.", "section-context");
    if (!incoming.length) addText(received, "p", "No incoming requests.", "section-context");
    if (!outgoing.length) addText(sent, "p", "No pending invitations.", "section-context");
}

async function changeFriend(type, name, action) {
    const message = location.hash === "#friends" ? friendsStatus : friendMessage;
    const added = action === "accept" || action === "add";
    friendToggle.disabled = true;
    for (const button of document.querySelectorAll(".friend-row button")) button.disabled = true;
    try {
        if (friendOwner) {
            const response = await fetch("/api/friends", {
                method: "PUT", headers: {"Content-Type": "application/json"},
                body: JSON.stringify({type, name, action, added})
            });
            if (!response.ok) throw new Error();
        } else {
            const next = friends.filter(item => item.type !== type || item.name !== name);
            if (added) next.push({type, name});
            localStorage.setItem("shared-lobby-friends", JSON.stringify(next));
            if (type === "sample") localStorage.setItem("shared-lobby-incoming", JSON.stringify(incoming.filter(item => item !== name)));
        }
        const messages = {send: "Request sent to ", cancel: "Canceled request to ", decline: "Declined request from ", remove: "Removed ", accept: "You’re now friends with ", add: "Added "};
        message.textContent = messages[action] + name + ".";
    } catch {
        message.textContent = "Couldn’t update this request. Check the list and try again.";
    }
    await loadFriends(friendOwner ? {username: friendOwner} : null);
}

function isFriend(type, name) {
    return friends.some(friend => friend.type === type && friend.name === name);
}

function updateFriendButton() {
    if (!viewedPlayer) return;
    const {type, name} = viewedPlayer;
    const added = isFriend(type, name);
    const self = type === "sample" ? name === "Me" : name === friendOwner;
    friendToggle.hidden = self;
    friendToggle.disabled = !friendReady;
    const real = type === "registered";
    const received = real === Boolean(friendOwner) && incoming.includes(name);
    const sent = real && outgoing.includes(name);
    friendToggle.dataset.action = added ? "remove" : received ? "accept" : sent ? "cancel" :
        !real ? "add" : friendOwner ? "send" : "login";
    const labels = {remove: "Remove friend", accept: "Accept request", cancel: "Cancel request", add: "Add friend", send: "Send friend request", login: "Sign in to add friend"};
    friendToggle.textContent = labels[friendToggle.dataset.action];
    friendToggle.setAttribute("aria-pressed", added);
    friendsLink.hidden = !added || self;
}

async function loadFriends(user) {
    const owner = user ? user.username : "";
    if (friendOwner !== owner) {
        friends = [];
        incoming = [];
        outgoing = [];
    }
    friendOwner = owner;
    friendReady = false;
    try {
        if (user) {
            const response = await fetch("/api/friends");
            if (!response.ok) throw new Error();
            const data = await response.json();
            if (owner !== friendOwner) return;
            friends = data.friends;
            incoming = data.incoming;
            outgoing = data.outgoing;
        } else {
            const saved = JSON.parse(localStorage.getItem("shared-lobby-friends") || "[]");
            if (Array.isArray(saved)) friends = saved;
            incoming = JSON.parse(localStorage.getItem("shared-lobby-incoming") || '["Jordan","Riley"]').filter(name => !isFriend("sample", name));
            outgoing = [];
        }
        friendReady = true;
    } catch {
        friendsStatus.textContent = "Couldn’t load friends. Refresh to try again.";
        friendMessage.textContent = "Couldn’t load friends. Refresh to try again.";
    }
    renderFriends();
    updateFriendButton();
    renderBoard();
}

friendToggle.onclick = function () {
    const action = friendToggle.dataset.action;
    if (action === "login") location.hash = "profile";
    else changeFriend(viewedPlayer.type, viewedPlayer.name, action);
};

friendsLink.onclick = function () {
    registered = viewedPlayer.type === "registered";
    friendsOnly = true;
    platformFilter.value = "";
    chooseGame(document.getElementById("player-game").textContent);
    location.hash = "leaderboard";
};

friendsFilter.onclick = function () {
    friendsOnly = !friendsOnly;
    rankSearch.value = "";
    limit = 10;
    renderBoard();
};
let boardGame = "Destiny 2";
let registered = false;
let entries = [];
let limit = 10;
let requestId = 0;
let boardMessage = "";

function showPage() {
    const visiting = location.hash.startsWith("#player/");
    document.getElementById("player-profile").hidden = !visiting;
    const page = ["#profile", "#compare", "#achievements", "#friends"].includes(location.hash) ? location.hash : "#leaderboard";
    const headings = {"#leaderboard": "Worldwide leaderboard", "#compare": "Player comparison", "#achievements": "Achievements", "#profile": "Player profile", "#friends": "Friends"};
    const matchup = page === "#compare" || page === "#achievements";
    document.getElementById("page-title").textContent = headings[page];
    document.title = headings[page] + " | Shared Lobby";
    document.body.dataset.view = page.slice(1);
    for (const picker of pickers) picker.open = false;
    board.hidden = visiting || page !== "#leaderboard";
    document.getElementById("board-info").hidden = board.hidden;
    document.querySelector(".game-context").hidden = !matchup;
    document.getElementById("matchup").hidden = !matchup;
    document.getElementById("compare").hidden = page !== "#compare";
    document.getElementById("achievements").hidden = page !== "#achievements";
    document.getElementById("profile").hidden = page !== "#profile";
    document.getElementById("profile-info").hidden = page !== "#profile";
    document.getElementById("friends").hidden = page !== "#friends";
    if (page === "#friends") {
        sharedGames.hidden = true;
        friendsStatus.textContent = "";
        showArena(activeGame);
        renderFriends();
        if (friendOwner) loadFriends({username: friendOwner});
    } else if (visiting) {
        sharedGames.hidden = true;
        openPlayer();
    } else if (matchup) {
        updatePlayers();
    } else if (!board.hidden) {
        if (activeGame !== boardGame) {
            boardGame = activeGame;
            loadBoard();
        }
        else {
            renderGamePicker(Object.keys(gameCatalog), false);
            renderBoard();
        }
    } else {
        sharedGames.hidden = true;
        document.getElementById("profile-game").dispatchEvent(new Event("profileopen"));
    }
    for (const link of document.querySelectorAll(".site-nav a")) {
        if (link.hash === page) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
    }
    window.scrollTo(0, 0);
}

function compareEntry(entry, game = boardGame, mine = entries.find(isMyEntry)) {
    activeGame = game;
    firstPlayer = players[0];
    secondPlayer = entry.player.isMe ? players[1] : entry.player;
    if (secondPlayer.stats[0].registered && mine && mine.player.name !== secondPlayer.name && mine.player.stats[0].registered) {
        firstPlayer = {...mine.player, isMe: true};
    }
    location.hash = "compare";
}

function addText(parent, tag, value, className = "") {
    const element = document.createElement(tag);
    element.className = className;
    element.textContent = value;
    parent.appendChild(element);
    return element;
}

function displayStat(entry, stat) {
    if (stat === "rate") return entry.rate.toFixed(1) + "%";
    if (stat === "kd") return entry.kd === null ? "—" : entry.kd.toFixed(2);
    return entry[stat].toLocaleString("en-US");
}

function showPodium(ranked) {
    podium.replaceChildren();
    podium.hidden = ranked.length === 0;
    for (const entry of ranked.slice(0, 3)) {
        const button = addText(podium, "button", "", "place place-" + entry.rank);
        button.title = "View " + entry.player.name + "’s profile";
        const medal = addText(button, "span", "", "medal");
        medal.innerHTML = `<svg viewBox="0 0 200 106" aria-hidden="true">
            <path fill="currentColor" d="M70 31 1 15 15 33 70 45ZM67 49 19 38 34 55 70 62ZM70 66 39 60 55 75 82 82ZM130 31 199 15 185 33 130 45ZM133 49 181 38 166 55 130 62ZM130 66 161 60 145 75 118 82Z"/>
            <path d="M100 3 143 25 138 72 100 103 62 72 57 25Z" stroke="currentColor" stroke-width="3" fill="#10191e"/>
            <path d="M100 10 136 29 132 69 100 95 68 69 64 29Z" fill="currentColor"/>
            <path d="M100 10 136 29 132 69 100 95Z" fill="#452f1f" opacity=".16"/>
            <path d="M64 29 100 10 136 29 100 20Z" fill="#fff" opacity=".55"/>
            <path d="M68 69 100 85 132 69 100 95Z" fill="#0a1319" opacity=".35"/>
        </svg>`;
        addText(medal, "b", entry.rank);
        addText(button, "strong", entry.player.name);
        addText(button, "span", playerPlatform(entry.player, boardGame), "place-platform");
        const label = rankSort.value === "kd" ? "K/D" : rankSort.selectedOptions[0].text.toLowerCase();
        addText(button, "span", displayStat(entry, rankSort.value) + " " + label, "place-score");
        button.addEventListener("click", () => visitPlayer(entry));
    }
}

function showRow(entry) {
    const row = document.createElement("tr");
    boardRows.appendChild(row);
    row.dataset.place = entry.rank;
    if (isMyEntry(entry)) row.id = "own-row";
    addText(row, "td", entry.rank);
    const name = addText(row, "td", "");
    const player = addText(name, "button", "", "row-player");
    player.setAttribute("aria-label", "View profile for " + entry.player.name);
    row.onclick = event => {
        if (!event.target.closest(".versus")) visitPlayer(entry);
    };
    const icon = addText(player, "span", entry.player.name.slice(0, 2).toUpperCase(), "avatar");
    icon.setAttribute("aria-hidden", "true");
    icon.style.setProperty("--hue", (entry.player.name.charCodeAt(0) * 37 + entry.player.name.length * 53) % 360);
    const details = addText(player, "div", entry.player.name);
    addText(details, "small", playerPlatform(entry.player, boardGame));
    for (const stat of ["rate", "wins", "matches", "kd", "hoursPlayed"]) {
        const cell = addText(row, "td", displayStat(entry, stat));
        if (stat === rankSort.value) cell.className = "chosen";
        if (stat === "rate") {
            const track = addText(cell, "span", "", "win-track");
            addText(track, "span", "").style.width = entry.rate + "%";
        }
    }
    const compare = addText(addText(row, "td", ""), "button", "Compare", "versus");
    compare.setAttribute("aria-label", entry.player.isMe ? "Compare me with Jordan" : "Compare with " + entry.player.name);
    compare.addEventListener("click", () => compareEntry(entry));
}

function isMyEntry(entry) {
    if (registered) return entry.player.name === document.getElementById("profile-username").textContent;
    return entry.player.isMe;
}

const spotlight = document.getElementById("spotlight");
let highlightedName = "";

function drawDistribution(ranked, query) {
    const panel = document.getElementById("rank-story");
    panel.hidden = ranked.length < 2;
    if (panel.hidden) return;
    const plot = document.getElementById("scatter");
    plot.replaceChildren();
    spotlight.replaceChildren();
    const byRate = [...ranked].sort((a, b) => a.rate - b.rate);
    const middle = Math.floor(byRate.length / 2);
    const median = (byRate[middle].rate + byRate[Math.floor((byRate.length - 1) / 2)].rate) / 2;
    const best = ranked.reduce((a, b) => a.rate >= b.rate ? a : b);
    const mostWins = ranked.reduce((a, b) => a.wins >= b.wins ? a : b);
    const mostMatches = Math.max(...ranked.map(entry => entry.matches));
    const step = Math.pow(10, Math.floor(Math.log10(mostMatches)));
    const maxX = Math.ceil(mostMatches / step) * step;
    const maxY = Math.max(10, Math.ceil(best.rate / 10) * 10);
    const takeaway = document.getElementById("rank-takeaway");
    const subject = entry => entry.player.isMe ? "You" : entry.player.name;
    const winsTie = ranked.filter(entry => entry.wins === mostWins.wins).length > 1;
    const rateTie = ranked.filter(entry => entry.rate === best.rate).length > 1;
    const winsStory = subject(mostWins) + (winsTie ? " tied for the most wins" : mostWins.player.isMe ? " have the most wins" : " has the most wins") + " (" + mostWins.wins + "). ";
    const rateStory = subject(best) + (rateTie ? " tied for the highest win rate" : best.player.isMe ? " lead by win rate" : " leads by win rate") + " at " + displayStat(best, "rate") + ".";
    takeaway.textContent = best === mostWins && !winsTie && !rateTie ?
        subject(best) + (best.player.isMe ? " lead" : " leads") + " in both wins (" + best.wins + ") and win rate (" + displayStat(best, "rate") + ")." :
        winsStory + rateStory;
    if (best.rate === byRate[0].rate) takeaway.textContent = "All " + ranked.length + " players have a " + displayStat(best, "rate") + " win rate.";
    for (const fraction of [0, .5, 1]) {
        const x = addText(plot, "span", (fraction * maxX).toLocaleString("en-US"), "x-tick");
        x.style.left = fraction * 100 + "%";
        const y = addText(plot, "span", fraction * maxY + "%", "y-tick");
        y.style.bottom = fraction * 100 + "%";
    }
    const line = addText(plot, "span", "", "median-line");
    line.style.bottom = median / maxY * 100 + "%";
    const dots = [];
    function highlight(entry) {
        spotlight.value = entry.player.name;
        highlightedName = spotlight.value;
        dots.forEach((dot, index) => dot.setAttribute("aria-pressed", ranked[index] === entry));
        const difference = entry.rate - median;
        const gap = Math.abs(difference).toFixed(1);
        const relative = Number(gap) === 0 ? "at the median" : gap + " percentage points " + (difference > 0 ? "above" : "below") + " the median";
        document.getElementById("spotlight-detail").textContent = entry.wins + " wins in " + entry.matches + " matches. " +
            displayStat(entry, "rate") + " is " + relative + " (" + median.toFixed(1) + "%).";
    }
    for (const entry of ranked) {
        const name = entry.player.name;
        spotlight.add(new Option("#" + entry.rank + "  " + name, name));
        const dot = addText(plot, "button", "", "scatter-dot");
        dot.style.left = entry.matches / maxX * 100 + "%";
        dot.style.bottom = entry.rate / maxY * 100 + "%";
        dot.title = name + " · " + entry.matches + " matches · " + displayStat(entry, "rate");
        dot.setAttribute("aria-label", dot.title);
        dot.onclick = () => highlight(entry);
        dots.push(dot);
    }
    spotlight.onchange = () => highlight(ranked[spotlight.selectedIndex]);
    const searched = query && ranked.find(entry => entry.player.name.toLowerCase().includes(query));
    highlight(searched || ranked.find(entry => entry.player.name === highlightedName) || ranked.find(isMyEntry) || ranked[0]);
}

function renderBoard() {
    const key = rankSort.value;
    const type = registered ? "registered" : "sample";
    const eligible = friendsOnly ? entries.filter(entry => isFriend(type, entry.player.name)) : entries;
    friendsFilter.setAttribute("aria-pressed", friendsOnly);
    if (!board.hidden) {
        const heading = friendsOnly ? "Friends leaderboard" : "Worldwide leaderboard";
        document.getElementById("page-title").textContent = heading;
        document.title = heading + " | Shared Lobby";
    }
    const ranked = eligible.filter(entry => !platformFilter.value || playerPlatform(entry.player, boardGame) === platformFilter.value);
    ranked.sort((a, b) => (b[key] ?? -1) - (a[key] ?? -1) || b.wins - a.wins || a.player.name.localeCompare(b.player.name));
    ranked.forEach((entry, index) => entry.rank = index + 1);
    const mine = ranked.find(isMyEntry);
    myRank.hidden = !mine;
    if (mine) myRank.textContent = "My rank #" + mine.rank;
    const mode = gameCatalog[boardGame].mode;
    document.getElementById("board-info").textContent = boardGame + "  ·  " + mode + "  ·  Lifetime  ·  " + ranked.length + (ranked.length === 1 ? " player" : " players");
    showPodium(ranked);
    for (const button of board.querySelectorAll("[data-sort]")) {
        button.parentElement.setAttribute("aria-sort", key === button.dataset.sort ? "descending" : "none");
    }
    const query = rankSearch.value.toLowerCase().trim();
    drawDistribution(ranked, query);
    const results = ranked.filter(entry => entry.player.name.toLowerCase().includes(query));
    boardRows.replaceChildren();
    results.slice(0, limit).forEach(showRow);
    document.getElementById("leaderboard-table").hidden = !results.length;
    boardStatus.textContent = boardMessage;
    if (!results.length && !boardMessage) {
        boardStatus.textContent = entries.length ? "No players match these filters. Try another name or platform." : "No registered players yet. Add your stats to take first place.";
        if (friendsOnly && !eligible.length) {
            boardStatus.textContent = friends.some(friend => friend.type === type) ?
                "Your friends have no results for this game. Try another game." :
                "No " + type + " friends yet. Turn off Friends only and open a player’s profile to add them.";
        }
    }
    morePlayers.hidden = results.length <= limit;
    document.getElementById("result-count").textContent = results.length ? Math.min(limit, results.length) + " of " + results.length + (results.length === 1 ? " player" : " players") : "";
}

async function loadBoard() {
    const current = ++requestId;
    limit = 10;
    rankSearch.value = "";
    entries = [];
    boardMessage = "";
    demoTab.setAttribute("aria-pressed", !registered);
    registeredTab.setAttribute("aria-pressed", registered);
    setPlatforms(platformFilter, boardGame, true);
    if (!board.hidden) renderGamePicker(Object.keys(gameCatalog), false);
    if (registered) {
        boardMessage = "Loading registered players…";
        renderBoard();
        try {
            const response = await fetch("/api/leaderboard?game=" + encodeURIComponent(boardGame), {cache: "no-store"});
            const data = await response.json();
            if (current !== requestId) return;
            boardMessage = "";
            for (const stats of data.entries) {
                const mode = gameCatalog[boardGame].mode;
                const player = {name: stats.username, platform: stats.platform, stats: [{...stats, game: boardGame, mode, period: "Lifetime", registered: true}]};
                entries.push({...stats, player});
            }
        } catch {
            if (current !== requestId) return;
            boardMessage = "Registered rankings are unavailable. Open the app through the Shared Lobby server or switch to sample players.";
        }
    } else {
        for (const player of players) {
            const stats = player.stats.find(item => item.game === boardGame);
            if (stats) entries.push({...stats, player});
        }
    }
    for (const entry of entries) {
        entry.rate = entry.wins / entry.matches * 100;
        entry.kd = killDeathRatio(entry);
    }
    renderBoard();
}

function showRegisteredBoard(game) {
    friendsOnly = false;
    registered = true;
    platformFilter.value = "";
    chooseGame(game);
    location.hash = "leaderboard";
}

function chooseGame(game) {
    boardGame = game;
    activeGame = game;
    if (!secondPlayer.stats.some(stat => stat.game === game)) secondPlayer = players[1];
    if (!firstPlayer.stats.some(stat => stat.game === game) || firstPlayer === secondPlayer) firstPlayer = players[0];
    if (!document.getElementById("matchup").hidden) updatePlayers();
    loadBoard();
}
for (const button of board.querySelectorAll("[data-sort]")) {
    button.onclick = function () {
        rankSort.value = button.dataset.sort;
        renderBoard();
    };
}
registeredTab.onclick = function () {
    registered = true;
    platformFilter.value = "";
    loadBoard();
};
demoTab.onclick = function () {
    registered = false;
    platformFilter.value = "";
    loadBoard();
};
rankSearch.oninput = renderBoard;
platformFilter.onchange = renderBoard;
rankSort.onchange = renderBoard;
myRank.onclick = function () {
    limit = entries.length;
    rankSearch.value = "";
    renderBoard();
    const row = document.getElementById("own-row");
    row.scrollIntoView({block: "center"});
    row.querySelector(".row-player").focus({preventScroll: true});
};
morePlayers.onclick = function () {
    limit += 10;
    renderBoard();
};
function visitPlayer(entry) {
    const group = registered ? "registered" : "sample";
    location.hash = "player/" + group + "/" + encodeURIComponent(entry.player.name) + "/" + encodeURIComponent(boardGame);
}

async function openPlayer() {
    viewedPlayer = null;
    friendToggle.hidden = friendsLink.hidden = true;
    friendMessage.textContent = "";
    const route = location.hash;
    const message = document.getElementById("player-message");
    const content = document.getElementById("player-content");
    const compare = document.getElementById("player-compare");
    const games = document.getElementById("player-games");
    const title = document.getElementById("page-title");
    title.textContent = "Player profile";
    compare.hidden = content.hidden = true;
    message.textContent = "Loading player…";
    try {
        const [, group, name, selected] = route.split("/").map(decodeURIComponent);
        let player = players.find(item => item.name === name);
        const ownStats = {};
        const username = document.getElementById("profile-username").textContent;
        if (group === "registered") {
            const results = await Promise.all(Object.keys(gameCatalog).map(async game => {
                const response = await fetch("/api/leaderboard?game=" + encodeURIComponent(game));
                const data = await response.json();
                const own = data.entries.find(item => item.username === username);
                if (own) ownStats[game] = {...own, game, registered: true, mode: gameCatalog[game].mode, period: "Lifetime"};
                const record = data.entries.find(item => item.username === name);
                if (record) return {...record, game, registered: true, mode: gameCatalog[game].mode, period: "Lifetime"};
            }));
            if (location.hash !== route) return;
            player = {name, stats: results.filter(Boolean)};
        }
        if (!player || !player.stats.length) throw new Error();
        title.textContent = name;
        viewedPlayer = {type: group, name};
        updateFriendButton();
        document.title = name + " | Shared Lobby";
        message.textContent = group === "registered" ? "Registered player" : "Sample player";
        games.replaceChildren();
        for (const stats of player.stats) {
            const button = addText(games, "button", stats.game, "action");
            const image = document.createElement("img");
            image.src = gameCatalog[stats.game].image;
            image.alt = "";
            button.prepend(image);
            button.onclick = () => {
                history.replaceState(null, "", route.slice(0, route.lastIndexOf("/") + 1) + encodeURIComponent(stats.game));
                displayGame(stats);
            };
        }
        function displayGame(stats) {
            showArena(stats.game);
            for (const button of games.children) button.setAttribute("aria-pressed", button.textContent === stats.game);
            document.getElementById("player-game").textContent = stats.game;
            document.getElementById("player-mode").textContent = [stats.platform || playerPlatform(player, stats.game), stats.mode, stats.period].join(" · ");
            document.getElementById("player-rate").textContent = (100 * stats.wins / stats.matches).toFixed(1) + "%";
            const numbers = document.getElementById("player-numbers");
            numbers.replaceChildren();
            const values = {Wins: stats.wins, Matches: stats.matches, "K/D ratio": killDeathRatio(stats)?.toFixed(2) ?? "—", Kills: stats.kills, Deaths: stats.deaths, "Hours played": stats.hoursPlayed};
            for (const [label, value] of Object.entries(values)) {
                const line = addText(numbers, "div", "");
                addText(line, "dt", label);
                addText(line, "dd", value.toLocaleString("en-US"));
            }
            const goals = getAchievements(stats);
            document.getElementById("player-progress").textContent = goals.filter(goal => goal.unlocked).length + " of " + goals.length + " lobby milestones unlocked";
            const rows = document.getElementById("player-goals");
            rows.replaceChildren();
            for (const goal of goals) {
                const row = addText(rows, "tr", "");
                addText(row, "th", goal.name);
                row.appendChild(achievementStatus(goal));
            }
            const own = ownStats[stats.game];
            compare.textContent = player.isMe ? "Compare with Jordan" : stats.registered && (!own || username === name) ? "Compare with sample Me" : "Compare with me";
            compare.onclick = () => {
                const opponent = stats.registered ? {name, platform: stats.platform, stats: [stats]} : player;
                const mine = own ? {player: {name: username, platform: own.platform, stats: [own]}} : null;
                compareEntry({player: opponent}, stats.game, mine);
            };
        }
        displayGame(player.stats.find(item => item.game === selected) || player.stats[0]);
        compare.hidden = content.hidden = false;
    } catch {
        if (location.hash === route) message.textContent = "Couldn’t load this player. Try opening their profile from the leaderboard again.";
    }
}

document.querySelector("#friends .section-link").onclick = function () {
    friendsOnly = false;
    registered = Boolean(friendOwner);
    platformFilter.value = "";
    loadBoard();
};
window.addEventListener("focus", function () {
    if (friendOwner && friendReady) loadFriends({username: friendOwner});
});
window.addEventListener("hashchange", showPage);
showPage();
loadBoard();

(function () {
    const profileOffline = document.getElementById("profile-offline");
    const profileStatus = document.getElementById("profile-status");
    const accountForm = document.getElementById("account-form");
    const usernameInput = document.getElementById("account-username");
    const passwordInput = document.getElementById("account-password");
    const registerButton = document.getElementById("account-register");
    const loginButton = document.getElementById("account-login");
    const signedIn = document.getElementById("profile-signed-in");
    const profileUsername = document.getElementById("profile-username");
    const logoutButton = document.getElementById("account-logout");
    const statsForm = document.getElementById("profile-stats");
    const statsGame = document.getElementById("profile-game");
    const statsPlatform = document.getElementById("profile-platform");
    const statsSave = document.getElementById("profile-save");
    const statsStatus = document.getElementById("stats-status");
    const statInputs = {
        wins: document.getElementById("profile-wins"),
        matches: document.getElementById("profile-matches"),
        kills: document.getElementById("profile-kills"),
        deaths: document.getElementById("profile-deaths"),
        hoursPlayed: document.getElementById("profile-hours")
    };
    for (const title of Object.keys(gameCatalog)) statsGame.add(new Option(title, title));
    let profileRequest = 0;

    function previewStats() {
        const game = statsGame.value;
        const sample = signedIn.hidden;
        const stats = sample ? players[0].stats.find(item => item.game === game) : {};
        if (!sample) {
            for (const [key, input] of Object.entries(statInputs)) {
                stats[key] = input.value === "" ? null : input.valueAsNumber;
            }
        }
        if (location.hash === "#profile") showArena(game);
        const info = gameCatalog[game];
        document.getElementById("profile-mode").textContent = "Enter lifetime stats for " + info.mode + ".";
        document.getElementById("preview-art").src = info.image;
        document.getElementById("preview-heading").textContent = game;
        document.getElementById("preview-info").textContent = info.mode + (sample ? " · Sample player" : " · Stat preview");
        const valid = stats.matches > 0 && stats.wins !== null && stats.wins >= 0 && stats.wins <= stats.matches;
        document.getElementById("preview-rate").textContent = valid ? (100 * stats.wins / stats.matches).toFixed(1) + "%" : "—";
        for (const key of ["wins", "matches", "hours"]) {
            const value = stats[key === "hours" ? "hoursPlayed" : key];
            document.getElementById("preview-" + key).textContent = value !== null && value >= 0 ? value.toLocaleString("en-US") : "—";
        }
        const kd = killDeathRatio(stats);
        document.getElementById("preview-kd").textContent = kd === null || kd < 0 ? "—" : kd.toFixed(2);
    }

    function openProfile() {
        const changed = statsGame.value !== activeGame;
        statsGame.value = activeGame;
        if (changed && !signedIn.hidden) loadStats();
        else previewStats();
    }

    async function request(path, method = "GET", data) {
        const options = { method, cache: "no-store" };
        if (data) {
            options.headers = { "Content-Type": "application/json" };
            options.body = JSON.stringify(data);
        }

        const response = await fetch(path, options);
        const result = await response.json();
        if (!response.ok) {
            const error = new Error(result.error || "Something went wrong. Try again.");
            error.status = response.status;
            throw error;
        }
        return result;
    }

    function setStatsDisabled(disabled) {
        statsPlatform.disabled = disabled;
        statsSave.disabled = disabled;
        for (const input of Object.values(statInputs)) {
            input.disabled = disabled;
        }
    }

    function clearStats() {
        setPlatforms(statsPlatform, statsGame.value);
        for (const input of Object.values(statInputs)) {
            input.value = "";
        }
        previewStats();
    }

    function showUser(user) {
        accountForm.hidden = Boolean(user);
        signedIn.hidden = !user;
        profileUsername.textContent = user ? user.username : "";
        loadFriends(user);
        if (user) {
            loadStats();
        } else {
            profileRequest += 1;
            clearStats();
            statsStatus.textContent = "";
        }
    }

    function showProfileError(error, status, networkMessage) {
        if (error.status === 401 && status === statsStatus) {
            showUser(null);
            profileStatus.textContent = "Sign in again to edit your stats.";
        } else {
            status.textContent = error.status ? error.message : networkMessage;
        }
    }

    async function loadStats() {
        const requestNumber = ++profileRequest;
        const game = statsGame.value;
        clearStats();
        setStatsDisabled(true);
        statsStatus.textContent = "Loading saved stats…";

        try {
            const { stats } = await request("/api/me/stats?game=" + encodeURIComponent(game));
            if (requestNumber !== profileRequest) {
                return;
            }

            if (stats) {
                statsPlatform.value = stats.platform;
                for (const [name, input] of Object.entries(statInputs)) {
                    input.value = stats[name];
                }
            }
            statsStatus.textContent = stats ? "" : "Save your stats to join this leaderboard.";
            setStatsDisabled(false);
            previewStats();
        } catch (error) {
            if (requestNumber === profileRequest) {
                showProfileError(error, statsStatus, "Couldn’t load saved stats. Reload the page to try again.");
            }
        }
    }

    async function initializeProfile() {
        try {
            const { user } = await request("/api/session");
            showUser(user);
        } catch {
            loadFriends(null);
            profileOffline.hidden = false;
        }
    }

    accountForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        const registering = event.submitter === registerButton;
        const path = registering ? "/api/register" : "/api/login";
        const credentials = { username: usernameInput.value.trim(), password: passwordInput.value };
        registerButton.disabled = true;
        loginButton.disabled = true;
        profileStatus.textContent = registering ? "Creating account…" : "Signing in…";

        try {
            const { user } = await request(path, "POST", credentials);
            passwordInput.value = "";
            profileStatus.textContent = "";
            showUser(user);
            statsGame.focus();
        } catch (error) {
            showProfileError(error, profileStatus, "Couldn’t connect. Try again in a moment.");
        } finally {
            registerButton.disabled = false;
            loginButton.disabled = false;
        }
    });

    logoutButton.addEventListener("click", async function () {
        const retryStats = statsSave.disabled;
        profileRequest += 1;
        logoutButton.disabled = true;
        statsGame.disabled = true;
        setStatsDisabled(true);
        profileStatus.textContent = "Signing out…";

        try {
            await request("/api/logout", "POST");
            showUser(null);
            profileStatus.textContent = "Signed out.";
            usernameInput.focus();
        } catch (error) {
            showProfileError(error, profileStatus, "Couldn’t sign out. Try again in a moment.");
            if (retryStats) {
                loadStats();
            } else {
                setStatsDisabled(false);
            }
        } finally {
            logoutButton.disabled = false;
            statsGame.disabled = false;
        }
    });

    statsForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        if (statsSave.disabled) {
            return;
        }
        const stats = { game: statsGame.value, platform: statsPlatform.value };
        for (const [name, input] of Object.entries(statInputs)) {
            stats[name] = input.valueAsNumber;
        }
        if (stats.wins > stats.matches) {
            statsStatus.textContent = "Wins can’t be higher than matches played.";
            return;
        }

        setStatsDisabled(true);
        statsGame.disabled = true;
        logoutButton.disabled = true;
        statsStatus.textContent = "Saving stats…";

        try {
            await request("/api/me/stats", "PUT", stats);
            statsStatus.textContent = "Stats saved for " + stats.game + ".";
            showRegisteredBoard(stats.game);
        } catch (error) {
            showProfileError(error, statsStatus, "Couldn’t save your stats. Try again in a moment.");
        } finally {
            setStatsDisabled(false);
            statsGame.disabled = false;
            logoutButton.disabled = false;
        }
    });

    statsGame.addEventListener("change", loadStats);
    statsGame.addEventListener("profileopen", openProfile);
    statsForm.addEventListener("input", previewStats);
    document.getElementById("profile-board").onclick = function () {
        if (!signedIn.hidden) showRegisteredBoard(statsGame.value);
        else chooseGame(statsGame.value);
    };
    openProfile();

    if (location.protocol === "file:") {
        loadFriends(null);
        profileOffline.hidden = false;
    } else {
        initializeProfile();
    }
})();

const gamePicker = document.getElementById("game-picker");
const pickers = [
    gamePicker,
    document.getElementById("first-picker"),
    document.getElementById("second-picker")
];
const gameControl = document.getElementById("game-control");
const selectedGameName = document.getElementById("selected-game-name");
const selectedGameImage = document.getElementById("selected-game-image");
const gameSearch = document.getElementById("game-search");
const gameSearchEmpty = document.getElementById("game-search-empty");
const gameList = document.getElementById("game-list");
const sharedGames = document.getElementById("shared-games");
const gameDetails = document.getElementById("game-details");
const rates = document.getElementById("rates");
const scorecard = document.getElementById("scorecard");
const scorecardEmpty = document.getElementById("scorecard-empty");
const achievementTable = document.getElementById("achievement-table");
const achievementRows = document.getElementById("achievement-rows");
const achievementEmpty = document.getElementById("achievement-empty");

let firstPlayer = players[0];
let secondPlayer = players[1];
let activeGame = "Destiny 2";

function showArena(game) {
    document.body.style.setProperty("--arena", "url(" + gameCatalog[game].arena + ")");
}

function setPlatforms(select, game, allPlatforms = false) {
    const previous = select.value;
    const choices = gameCatalog[game].platforms;
    select.replaceChildren();
    if (allPlatforms) select.add(new Option("All platforms", ""));
    for (const platform of choices) select.add(new Option(platform, platform));
    if (choices.includes(previous)) select.value = previous;
}

function showPlayerOptions(side, currentPlayer, otherPlayer) {
    const options = document.getElementById(side + "-options");
    options.textContent = "";

    const choices = [...players];
    if (secondPlayer.stats[0].registered) choices.unshift(secondPlayer);
    if (side === "first" && firstPlayer.stats[0].registered) choices.unshift(firstPlayer);
    for (const player of choices) {
        if ((side === "second" && player.isMe) || (side === "first" && player === secondPlayer && player.stats[0].registered)) {
            continue;
        }

        const item = document.createElement("li");
        const option = document.createElement("button");
        option.className = "player-option";
        option.type = "button";
        option.disabled = player === otherPlayer;
        option.setAttribute("aria-pressed", player === currentPlayer);

        const name = document.createElement("span");
        name.className = "option-name";
        name.textContent = player.name;

        const platform = document.createElement("span");
        platform.className = "option-platform";
        platform.textContent = playerPlatform(player, activeGame);

        option.appendChild(name);
        option.appendChild(platform);

        if (player === currentPlayer || player === otherPlayer) {
            const status = document.createElement("span");
            status.className = "option-status";
            status.textContent = "Selected";
            if (player === otherPlayer) {
                status.textContent = side === "first" ? "On right" : "On left";
            }
            option.appendChild(status);
        }

        option.addEventListener("click", function () {
            document.getElementById(side + "-picker").open = false;
            if (player !== currentPlayer) {
                if (side === "first") {
                    firstPlayer = player;
                } else {
                    secondPlayer = player;
                }
                updatePlayers();
            }
            document.getElementById(side + "-player").focus();
        });

        item.appendChild(option);
        options.appendChild(item);
    }
}

function fillPlayerStats(side, stats) {
    const rate = stats.wins / stats.matches * 100;
    const roundedRate = Math.round(rate * 10) / 10;
    const kd = killDeathRatio(stats);

    document.getElementById(side + "-wins").textContent = stats.wins;
    document.getElementById(side + "-matches").textContent = stats.matches;
    document.getElementById(side + "-rate").textContent = roundedRate + "%";
    const wins = stats.wins === 1 ? "1 win" : stats.wins + " wins";
    const matches = stats.matches === 1 ? "1 match" : stats.matches + " matches";
    document.getElementById(side + "-record").textContent = wins + " in " + matches;
    document.getElementById(side + "-bar").style.width = rate + "%";
    document.getElementById(side + "-kills").textContent = stats.kills ?? "—";
    document.getElementById(side + "-deaths").textContent = stats.deaths ?? "—";
    document.getElementById(side + "-kd").textContent = kd === null ? "—" : kd.toFixed(2);
    document.getElementById(side + "-hours").textContent = stats.hoursPlayed ?? "—";

    return rate;
}

function highlightLeader(stat, firstValue, secondValue) {
    const comparable = firstValue !== null && secondValue !== null;
    document.getElementById("first-" + stat).classList.toggle("stat-lead", comparable && firstValue > secondValue);
    document.getElementById("second-" + stat).classList.toggle("stat-lead", comparable && secondValue > firstValue);
}

function achievementStatus(goal) {
    const cell = document.createElement("td");
    cell.className = "achievement-status";
    cell.dataset.unlocked = goal.unlocked;
    const state = document.createElement("span");
    state.textContent = goal.unlocked ? "✓ Unlocked" : (goal.value ?? "—") + " / " + goal.target;
    const track = document.createElement("span");
    track.className = "goal-track";
    const progress = document.createElement("span");
    progress.style.width = Math.min(100, goal.value / goal.target * 100) + "%";
    track.appendChild(progress);
    cell.append(state, track);
    return cell;
}

function showAchievements(game) {
    const firstAchievements = getAchievements(game.firstStats);
    const secondAchievements = getAchievements(game.secondStats);
    achievementRows.textContent = "";
    for (let i = 0; i < firstAchievements.length; i++) {
        const row = document.createElement("tr");
        const label = document.createElement("th");
        label.scope = "row";
        label.textContent = firstAchievements[i].name;
        row.append(achievementStatus(firstAchievements[i]), label, achievementStatus(secondAchievements[i]));
        achievementRows.appendChild(row);
    }

    if (document.body.dataset.view === "achievements") {
        for (const side of ["first", "second"]) {
            const goals = side === "first" ? firstAchievements : secondAchievements;
            const count = goals.filter(goal => goal.unlocked).length;
            document.getElementById(side + "-rate").textContent = count + "/" + goals.length;
            document.getElementById(side + "-record").textContent = count === goals.length ? "All unlocked" : goals.length - count + " remaining";
            document.getElementById(side + "-bar").style.width = count / goals.length * 100 + "%";
        }
    }
    document.getElementById("first-achievement-name").textContent = firstPlayer.name;
    document.getElementById("second-achievement-name").textContent = secondPlayer.name;
    achievementTable.hidden = false;
    achievementEmpty.hidden = true;
    return {
        first: firstAchievements.filter(achievement => achievement.unlocked).map(achievement => achievement.name),
        second: secondAchievements.filter(achievement => achievement.unlocked).map(achievement => achievement.name)
    };
}

function describeLead(lead, stat, tieMessage) {
    if (lead === 0) {
        return tieMessage;
    }

    const leader = lead > 0 ? firstPlayer : secondPlayer;
    return leader.isMe ? "you have " + stat : leader.name + " has " + stat;
}

function describeComparison(firstWins, secondWins, firstRate, secondRate) {
    const winsLead = Math.sign(firstWins - secondWins);
    const rateLead = Math.sign(firstRate - secondRate);

    if (winsLead === 0 && rateLead === 0) {
        return "Wins and win rate are tied.";
    }

    let summary = describeLead(winsLead, "more wins", "wins are tied");
    if (winsLead === rateLead) {
        summary += " and the higher win rate";
    } else {
        summary += ", while " + describeLead(rateLead, "the higher win rate", "win rate is tied");
    }

    return summary.charAt(0).toUpperCase() + summary.slice(1) + ".";
}

let perTen = true;
const averageButton = document.getElementById("average");
const totalButton = document.getElementById("totals");

function drawMatchStory(game) {
    const left = game.firstStats;
    const right = game.secondStats;
    const bars = document.getElementById("pair-bars");
    const legend = document.getElementById("pair-key");
    bars.replaceChildren();
    legend.replaceChildren();
    document.getElementById("match-story").hidden = false;
    averageButton.setAttribute("aria-pressed", perTen);
    totalButton.setAttribute("aria-pressed", !perTen);
    document.getElementById("match-question").textContent = perTen ? "Over 10 matches" : "Lifetime results";
    const first = firstPlayer.isMe ? "You" : firstPlayer.name;
    const second = secondPlayer.name;
    const rate = player => (player.wins * 10 / player.matches).toFixed(1);
    const summary = document.getElementById("match-takeaway");
    const totals = first + " won " + left.wins + " of " + left.matches + " matches. " + second + " won " + right.wins + " of " + right.matches + ".";
    const averages = first + (firstPlayer.isMe ? " average " : " averages ") + rate(left) + " wins per 10 matches. " + second + " averages " + rate(right) + ".";
    const reversal = (left.wins - right.wins) * (left.wins / left.matches - right.wins / right.matches) < 0;
    summary.textContent = perTen ? averages : totals;
    if (reversal && rate(left) !== rate(right)) {
        const moreWins = left.wins > right.wins ? first : second;
        const higherRate = left.wins > right.wins ? second : first;
        const gap = Math.abs(left.wins - right.wins);
        const extra = Math.abs(left.matches - right.matches);
        const prefix = moreWins + " won " + gap + " more " + (gap === 1 ? "match" : "matches") +
            " but played " + extra + " more. ";
        summary.textContent = perTen ? prefix + averages : totals + " " + higherRate +
            (higherRate === "You" ? " have" : " has") + " the higher win rate.";
    }
    addText(legend, "span", firstPlayer.name);
    addText(legend, "span", second);
    for (const key of ["wins", "kills", "deaths"]) {
        const row = addText(bars, "div", "", "pair-row");
        addText(row, "span", key[0].toUpperCase() + key.slice(1));
        const tracks = addText(row, "div", "");
        const values = [left, right].map(stats => perTen ? stats[key] * 10 / stats.matches : stats[key]);
        const max = perTen && key === "wins" ? 10 : Math.max(...values, 1);
        values.forEach((value, index) => {
            const track = addText(tracks, "div", "", "pair-track");
            addText(track, "span", "").style.width = value / max * 100 + "%";
            const label = perTen ? value.toFixed(1) : value.toLocaleString("en-US");
            addText(track, "b", label);
            track.setAttribute("aria-label", (index ? second : first) + " " + label + " " + key);
        });
    }
    averageButton.onclick = () => { perTen = true; drawMatchStory(game); };
    totalButton.onclick = () => { perTen = false; drawMatchStory(game); };
}

function openScorecard(game) {
    drawMatchStory(game);
    activeGame = game.firstStats.game;
    gameDetails.textContent = activeGame + " · " + game.firstStats.mode + " · " + game.firstStats.period;
    document.getElementById("metric-label").textContent = document.body.dataset.view === "achievements" ? "Unlocked" : "Win rate";

    const firstRate = fillPlayerStats("first", game.firstStats);
    const secondRate = fillPlayerStats("second", game.secondStats);
    const firstKd = killDeathRatio(game.firstStats);
    const secondKd = killDeathRatio(game.secondStats);
    highlightLeader("wins", game.firstStats.wins, game.secondStats.wins);
    highlightLeader("kd", firstKd === null ? null : Number(firstKd.toFixed(2)), secondKd === null ? null : Number(secondKd.toFixed(2)));
    document.getElementById("comparison-summary").textContent = describeComparison(
        game.firstStats.wins, game.secondStats.wins, firstRate, secondRate
    );

    const achievements = showAchievements(game);
    showMatchAnalysis({
        game: game.firstStats.game,
        mode: game.firstStats.mode,
        period: game.firstStats.period,
        first: { name: firstPlayer.name, platform: playerPlatform(firstPlayer, activeGame), ...game.firstStats, achievements: achievements.first },
        second: { name: secondPlayer.name, platform: playerPlatform(secondPlayer, activeGame), ...game.secondStats, achievements: achievements.second }
    });

    scorecardEmpty.hidden = true;
    scorecard.hidden = false;
    rates.hidden = false;
}

function filterGames() {
    const query = gameSearch.value.trim().toLowerCase();
    let hasMatches = false;

    for (const item of gameList.children) {
        const name = item.querySelector(".game-name").textContent.toLowerCase();
        const matches = name.includes(query);
        item.hidden = !matches;
        hasMatches = hasMatches || matches;
    }

    gameSearchEmpty.hidden = hasMatches;
    gameList.scrollTop = 0;
}

function renderGamePicker(games, shared) {
    gameList.textContent = "";
    gameSearch.value = "";
    const selected = shared ? activeGame : boardGame;
    sharedGames.hidden = games.length === 0 || document.body.dataset.view === "profile";
    if (sharedGames.hidden) return;
    showArena(selected);
    selectedGameName.textContent = selected;
    selectedGameImage.src = gameCatalog[selected].image;
    document.getElementById("games-heading").textContent = (shared ? "Shared games" : "All games") + " (" + games.length + ")";
    for (const name of games) {
        const item = document.createElement("li");
        item.className = "game-item";
        const button = document.createElement("button");
        button.className = "game-button";
        button.type = "button";

        button.dataset.game = name;
        button.setAttribute("aria-pressed", name === selected);
        const image = gameCatalog[name].image;
        if (image) {
            const thumbnail = document.createElement("img");
            thumbnail.className = "game-thumbnail";
            thumbnail.loading = "lazy";
            thumbnail.src = image;
            thumbnail.alt = "";
            button.appendChild(thumbnail);
        }

        const copy = document.createElement("span");
        copy.className = "game-option-copy";
        const title = document.createElement("span");
        title.className = "game-name";
        title.textContent = name;
        const details = document.createElement("span");
        details.className = "game-option-details";
        details.textContent = gameCatalog[name].mode;

        copy.appendChild(title);
        copy.appendChild(details);
        button.appendChild(copy);
        item.appendChild(button);
        gameList.appendChild(item);

        button.addEventListener("click", function () {
            gamePicker.open = false;
            chooseGame(button.dataset.game);
            gameControl.focus();
        });
    }
    filterGames();
}

function showSharedGames() {
    const shared = [];
    for (const firstStats of firstPlayer.stats) {
        const secondStats = secondPlayer.stats.find(stats => stats.game === firstStats.game &&
            stats.mode === firstStats.mode && stats.period === firstStats.period);
        if (secondStats) shared.push({firstStats, secondStats});
    }
    if (shared.length) {
        openScorecard(shared.find(game => game.firstStats.game === activeGame) || shared[0]);
        renderGamePicker(shared.map(game => game.firstStats.game), true);
        return;
    }

    gamePicker.open = false;
    sharedGames.hidden = true;
    gameDetails.textContent = "No shared games";
    rates.hidden = true;
    document.getElementById("match-story").hidden = true;
    scorecard.hidden = true;
    scorecardEmpty.hidden = false;
    achievementRows.textContent = "";
    achievementTable.hidden = true;
    achievementEmpty.hidden = false;
    showMatchAnalysis(null);
}

function updatePlayers() {
    showSharedGames();
    const saved = firstPlayer.stats[0].registered;
    document.querySelector(".first-player .player-menu-title").textContent = saved ? "Players" : "Sample players";
    document.querySelector(".data-label").textContent = saved && secondPlayer.stats[0].registered ? "Registered players" :
        saved || secondPlayer.stats[0].registered ? "Sample vs. registered player" : "Sample data";
    document.querySelector(".second-player .player-menu-title").textContent = secondPlayer.stats[0].registered ? "Players" : "Sample players";
    document.getElementById("first-name").textContent = firstPlayer.name;
    document.getElementById("second-name").textContent = secondPlayer.name;
    document.getElementById("first-platform").textContent = playerPlatform(firstPlayer, activeGame);
    document.getElementById("second-platform").textContent = playerPlatform(secondPlayer, activeGame);
    document.getElementById("first-rate-name").textContent = firstPlayer.name;
    document.getElementById("second-rate-name").textContent = secondPlayer.name;
    document.getElementById("first-stat-name").textContent = firstPlayer.name;
    document.getElementById("second-stat-name").textContent = secondPlayer.name;
    showPlayerOptions("first", firstPlayer, secondPlayer);
    showPlayerOptions("second", secondPlayer, firstPlayer);
}

gameSearch.addEventListener("input", filterGames);

gamePicker.addEventListener("toggle", function () {
    if (gamePicker.open) {
        gameSearch.focus();
    } else {
        gameSearch.value = "";
        filterGames();
    }
});

for (const picker of pickers) {
    picker.addEventListener("focusout", function (event) {
        if (event.relatedTarget && !picker.contains(event.relatedTarget)) {
            picker.open = false;
        }
    });

    picker.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && picker.open) {
            event.preventDefault();
            picker.open = false;
            picker.querySelector("summary").focus();
        }
    });
}

document.addEventListener("click", function (event) {
    for (const picker of pickers) {
        if (!picker.contains(event.target)) {
            picker.open = false;
        }
    }
});


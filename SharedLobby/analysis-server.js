const { players, getAchievements, playerPlatform } = require("./sample-data");

const savedAnalyses = new Map();

function playerResults(player, stats) {
    return {
        name: player.name,
        platform: playerPlatform(player, stats.game),
        wins: stats.wins,
        matches: stats.matches,
        winRate: Math.round(stats.wins / stats.matches * 1000) / 10,
        kills: stats.kills,
        deaths: stats.deaths,
        killDeathRatio: stats.deaths ? Math.round(stats.kills / stats.deaths * 100) / 100 : null,
        lifetimeHoursPlayed: stats.hoursPlayed,
        achievements: getAchievements(stats).filter(item => item.unlocked).map(item => item.name)
    };
}

async function requestAnalysis(match) {
    const result = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: {
            Authorization: "Bearer " + process.env.OPENAI_API_KEY,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            model: process.env.OPENAI_MODEL || "gpt-5-mini",
            store: false,
            max_output_tokens: 500,
            reasoning: { effort: "minimal" },
            instructions: "Compare the two players in 2 or 3 short sentences using only the supplied sample statistics. Use actual numbers and distinguish wins, win rate, K/D and lifetime playtime. Mention a milestone if it adds context. Address the player named Me as you. Describe the tradeoffs without claiming either player is better overall. Return plain text.",
            input: JSON.stringify(match)
        }),
        signal: AbortSignal.timeout(20000)
    });

    if (!result.ok) {
        throw new Error("Analysis request failed.");
    }

    const data = await result.json();
    const analysis = (data.output || [])
        .filter(item => item.type === "message")
        .flatMap(item => item.content)
        .filter(item => item.type === "output_text")
        .map(item => item.text)
        .join(" ").trim();

    if (!analysis) {
        throw new Error("The analysis was empty.");
    }
    return analysis;
}

module.exports = async function analyzeMatchup(request, response) {
    const { game, first, second } = request.body || {};
    const firstPlayer = players.find(player => player.name === first);
    const secondPlayer = players.find(player => player.name === second && !player.isMe);
    const firstStats = firstPlayer?.stats.find(stats => stats.game === game);
    const secondStats = secondPlayer?.stats.find(stats => stats.game === game &&
        stats.mode === firstStats?.mode && stats.period === firstStats?.period);

    if (firstPlayer === secondPlayer || !firstStats || !secondStats) {
        return response.status(400).json({ error: "Pick two different sample players with a shared game." });
    }
    if (!process.env.OPENAI_API_KEY) {
        return response.status(503).json({ error: "Live analysis needs an OpenAI API key on the server. The sample analysis is available above." });
    }

    const key = JSON.stringify([game, first, second]);
    if (!savedAnalyses.has(key)) {
        savedAnalyses.set(key, requestAnalysis({
            game,
            mode: firstStats.mode,
            period: firstStats.period,
            first: playerResults(firstPlayer, firstStats),
            second: playerResults(secondPlayer, secondStats)
        }));
    }

    try {
        return response.json({ analysis: await savedAnalyses.get(key) });
    } catch {
        savedAnalyses.delete(key);
        return response.status(502).json({ error: "Live analysis couldn't load. Try again in a moment." });
    }
};

const sampleAnalysis = {
    "Destiny 2|Me|Jordan": "You won six more matches and played 26 more hours. Jordan won 60% of his matches to your 50%, and his K/D was 1.37 to your 1.22. You reached the 25-win and 50-match milestones, while Jordan reached the 1.25 K/D milestone.",
    "Destiny 2|Me|Riley": "You logged 14 more hours and won three more matches. Riley had the higher win rate at 54% to your 50%, while you had the higher K/D at 1.22 to 1.11. Both of you reached 25 wins, 50 matches, and 75 hours.",
    "Destiny 2|Jordan|Riley": "Riley won three more matches and reached 25 wins and 50 matches. Jordan won 60% of his matches to Riley’s 54%, and his K/D was 1.37 to Riley’s 1.11. Riley had 12 more hours of playtime.",
    "Call of Duty|Me|Jordan": "Jordan won one more match and played 13 more hours. You had the higher win rate (56.3% to 52.8%) and K/D (1.28 to 1.10). You also reached the 1.25 K/D milestone."
};

const analysisPanel = document.getElementById("analysis");
const analysisText = document.getElementById("analysis-text");
const analysisSource = document.getElementById("analysis-source");
const analysisStatus = document.getElementById("analysis-status");
const analysisButton = document.getElementById("generate-analysis");
let analysisMatch;

function showMatchAnalysis(match) {
    analysisMatch = match;
    analysisPanel.hidden = !match;
    analysisStatus.hidden = true;
    analysisButton.disabled = false;
    if (!match) {
        return;
    }

    const forward = [match.game, match.first.name, match.second.name].join("|");
    const reverse = [match.game, match.second.name, match.first.name].join("|");
    const example = !match.first.registered && !match.second.registered && (sampleAnalysis[forward] || sampleAnalysis[reverse]);
    const first = match.first;
    const second = match.second;
    const gap = 100 * (first.wins / first.matches - second.wins / second.matches);
    const leader = gap > 0 ? first.name : second.name;
    const lead = leader === "Me" ? "You lead" : leader + " leads";
    const summary = gap === 0 ? "Both players have the same win rate." :
        lead + " by " + Math.abs(gap).toFixed(1) + " percentage points in win rate.";
    const record = (p) => (p.name === "Me" ? "You won " : p.name + " won ") + p.wins + " of " + p.matches + " matches";
    analysisText.textContent = example || summary + " " + record(first) + ". " + record(second) + ".";
    analysisSource.textContent = example ? "Sample AI analysis" : "Based on lifetime results";
    analysisButton.hidden = location.protocol === "file:" || first.registered || second.registered;
}

analysisButton.addEventListener("click", async function () {
    const match = analysisMatch;
    if (!match) {
        return;
    }

    analysisButton.disabled = true;
    analysisStatus.hidden = false;
    analysisStatus.textContent = "Generating analysis…";

    try {
        const response = await fetch("/api/analysis", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ game: match.game, first: match.first.name, second: match.second.name })
        });
        const result = await response.json();
        if (!response.ok) {
            throw new Error(result.error || "Live analysis is unavailable. Try again.");
        }
        if (analysisMatch === match) {
            analysisText.textContent = result.analysis;
            analysisSource.textContent = "Live AI analysis";
            analysisStatus.hidden = true;
        }
    } catch (error) {
        if (analysisMatch === match) {
            analysisStatus.textContent = error.message;
        }
    } finally {
        if (analysisMatch === match) {
            analysisButton.disabled = false;
        }
    }
});

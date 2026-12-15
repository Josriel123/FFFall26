const platforms = ["PlayStation 5", "Steam (PC)", "Epic Games Store (PC)", "Xbox Series X|S"];
const gameCatalog = {
    "Destiny 2": { mode: "Crucible", image: "images/destiny-2.jpg", arena: "arena.webp", platforms },
    "Call of Duty": { mode: "Multiplayer", image: "images/call-of-duty.jpg", arena: "arena-call-of-duty.webp", platforms },
    "Fortnite": { mode: "Battle Royale", image: "images/fortnite.jpg", arena: "images/fortnite-arena.jpg", platforms: [platforms[0], platforms[2], platforms[3]] },
    "VALORANT": { mode: "Competitive", image: "images/valorant.jpg", arena: "images/valorant-arena.jpg", platforms: [platforms[0], "Riot Client (PC)", platforms[3]] },
    "Apex Legends": { mode: "Battle Royale", image: "images/apex-legends.jpg", arena: "images/apex-legends-arena.jpg", platforms: [platforms[0], platforms[1], "EA app (PC)", platforms[3]] },
    "Overwatch": { mode: "Competitive", image: "images/overwatch.jpg", arena: "images/overwatch-arena.jpg", platforms: [platforms[0], platforms[1], "Battle.net (PC)", platforms[3]] },
    "Marvel Rivals": { mode: "Competitive", image: "images/marvel-rivals.jpg", arena: "images/marvel-rivals-arena.jpg", platforms },
    "THE FINALS": { mode: "Cashout", image: "images/the-finals.jpg", arena: "images/the-finals-arena.jpg", platforms: [platforms[0], platforms[1], platforms[3]] }
};

function playerPlatform(player, game) {
    const options = gameCatalog[game].platforms;
    if (options.includes(player.platform)) return player.platform;
    return options.length === 4 ? options[2] : options[1];
}

const players = [
    {
        name: "Me",
        isMe: true,
        platform: "PlayStation 5",
        stats: [
            { game: "Destiny 2", mode: "Crucible", period: "Lifetime", wins: 30, matches: 60, kills: 742, deaths: 610, hoursPlayed: 98 },
            { game: "Call of Duty", mode: "Multiplayer", period: "Lifetime", wins: 18, matches: 32, kills: 450, deaths: 352, hoursPlayed: 55 }
        ]
    },
    {
        name: "Jordan",
        platform: "Steam (PC)",
        stats: [
            { game: "Destiny 2", mode: "Crucible", period: "Lifetime", wins: 24, matches: 40, kills: 508, deaths: 370, hoursPlayed: 72 },
            { game: "Call of Duty", mode: "Multiplayer", period: "Lifetime", wins: 19, matches: 36, kills: 483, deaths: 441, hoursPlayed: 68 }
        ]
    },
    {
        name: "Riley",
        platform: "Epic Games Store (PC)",
        stats: [
            { game: "Destiny 2", mode: "Crucible", period: "Lifetime", wins: 27, matches: 50, kills: 611, deaths: 548, hoursPlayed: 84 }
        ]
    }
];

const roster = [
    ["Vesper", 1, 186, 240, 3702, 1589, 364, 90, 152, 1956, 1301, 178],
    ["Kairo", 0, 132, 180, 2590, 1311, 295, 148, 201, 3213, 1456, 318],
    ["Nyx", 3, 211, 293, 4892, 2234, 410, 48, 89, 1154, 991, 126],
    ["Solstice", 2, 115, 166, 2152, 1261, 224, 176, 222, 3802, 1824, 330],
    ["Ghostline", 1, 84, 124, 1802, 1121, 183, 86, 137, 1904, 1568, 159],
    ["Mako", 0, 169, 255, 3890, 2001, 350, 74, 144, 1631, 1498, 195],
    ["Rio", 3, 62, 96, 1240, 799, 128, 128, 182, 2765, 1664, 208],
    ["Frostbyte", 1, 93, 148, 2151, 1301, 192, 47, 91, 1281, 840, 95],
    ["Eclipse", 2, 54, 88, 1151, 903, 111, 104, 165, 2005, 1532, 189],
    ["Nori", 3, 107, 182, 2460, 1410, 257, 187, 304, 4310, 2698, 367],
    ["Lumen", 0, 66, 118, 1525, 1230, 156, 36, 59, 765, 598, 81],
    ["Onyx", 1, 78, 147, 2145, 1568, 162, 127, 193, 3056, 1534, 240],
    ["Pico", 2, 26, 51, 663, 501, 64, 46, 86, 1203, 912, 112],
    ["Rook", 3, 54, 111, 1411, 1331, 154, 63, 132, 1532, 1264, 155],
    ["Mica", 1, 88, 190, 2011, 2141, 233, 97, 205, 2915, 2071, 248],
    ["Drift", 0, 33, 79, 978, 903, 102, 101, 160, 2460, 1581, 179],
    ["Cobalt", 2, 37, 98, 1001, 1211, 135, 83, 174, 1654, 1802, 202]
];

for (const row of roster) {
    const [name, platform, wins, matches, kills, deaths, hoursPlayed] = row;
    players.push({
        name,
        platform: platforms[platform],
        stats: [
            { game: "Destiny 2", mode: "Crucible", period: "Lifetime", wins, matches, kills, deaths, hoursPlayed },
            { game: "Call of Duty", mode: "Multiplayer", period: "Lifetime", wins: row[7], matches: row[8], kills: row[9], deaths: row[10], hoursPlayed: row[11] }
        ]
    });
}

const otherResults = {
    "Fortnite": [
        [16, 128, 316, 112, 54], [12, 112, 244, 100, 42], [21, 146, 331, 125, 73],
        [38, 310, 620, 272, 103], [9, 133, 219, 124, 61], [18, 207, 439, 189, 96],
        [28, 169, 533, 141, 80], [36, 193, 570, 157, 92], [4, 82, 126, 78, 31],
        [18, 111, 350, 93, 43], [24, 214, 498, 190, 98], [42, 241, 832, 199, 116],
        [6, 104, 156, 98, 45], [10, 104, 188, 94, 48], [21, 201, 428, 180, 86],
        [54, 258, 776, 204, 133], [12, 174, 301, 162, 72], [31, 274, 593, 243, 127],
        [18, 119, 256, 101, 53], [8, 121, 136, 113, 48]
    ],
    "VALORANT": [
        [44, 82, 1314, 1190, 59], [54, 97, 1696, 1322, 78], null,
        [105, 171, 2953, 2208, 140], [66, 126, 1920, 1808, 91], [113, 190, 3094, 2757, 165],
        [68, 124, 2050, 1912, 98], [35, 80, 1168, 1271, 66], [149, 218, 3870, 2789, 182],
        [80, 159, 2525, 2191, 112], [54, 83, 1492, 1002, 69], [73, 154, 2246, 2374, 108],
        [51, 87, 1357, 1111, 71], [117, 171, 3298, 2241, 153], [42, 102, 1512, 1593, 78],
        [62, 139, 1926, 2058, 111], [136, 220, 3754, 3048, 168], [64, 111, 1871, 1690, 83],
        [78, 147, 2220, 2060, 121], [33, 76, 978, 1124, 62]
    ],
    "Apex Legends": [
        [14, 150, 257, 170, 70], [19, 140, 326, 148, 65], [7, 99, 146, 114, 37],
        [48, 295, 670, 306, 110], [9, 156, 226, 182, 75], [6, 73, 108, 92, 26],
        [18, 112, 244, 134, 51], [18, 193, 345, 211, 85], [18, 176, 324, 197, 67],
        [66, 321, 877, 335, 150], [5, 114, 137, 130, 43], [14, 163, 256, 175, 81],
        [23, 183, 365, 200, 93], [11, 164, 221, 186, 65], [39, 206, 519, 231, 117],
        [25, 203, 368, 251, 94], [7, 134, 163, 165, 62], [26, 167, 342, 187, 78],
        [59, 255, 721, 268, 108], [31, 221, 452, 242, 82]
    ],
    "Overwatch": [
        [51, 90, 1560, 670, 38], [35, 70, 977, 558, 32], [92, 137, 2652, 881, 63],
        [97, 184, 2872, 1449, 77], [88, 167, 2738, 1284, 71], [70, 126, 2405, 882, 55],
        [60, 114, 1638, 998, 50], [17, 41, 453, 380, 17], [166, 276, 4457, 2077, 124],
        [75, 124, 2358, 927, 60], [131, 244, 3998, 1891, 111], [114, 202, 3508, 1389, 97],
        [114, 166, 3384, 964, 82], [68, 133, 2290, 972, 58], [90, 179, 2584, 1577, 86],
        [34, 76, 1031, 631, 32], [72, 113, 2010, 744, 51], [58, 139, 1842, 1276, 66],
        [46, 90, 1254, 769, 39], [56, 99, 1851, 693, 43]
    ],
    "Marvel Rivals": [
        [37, 71, 1066, 510, 29], [63, 102, 1743, 747, 48], [28, 64, 904, 475, 23],
        [84, 154, 2663, 1131, 64], [80, 127, 2307, 886, 56], [72, 133, 2068, 982, 53],
        [105, 150, 3032, 899, 69], [24, 63, 800, 573, 24], [68, 109, 1947, 840, 48],
        [21, 53, 752, 424, 19], [69, 134, 1918, 953, 52], [88, 156, 2722, 1096, 61],
        [73, 162, 2468, 1366, 68], [56, 104, 1708, 824, 39], [82, 143, 2672, 1094, 64],
        [63, 119, 1772, 937, 47], [41, 102, 1536, 858, 38], [152, 224, 4504, 1438, 96],
        [80, 155, 2444, 1062, 62], [131, 201, 4055, 1271, 83]
    ],
    "THE FINALS": [
        [32, 101, 894, 726, 53], [19, 84, 727, 568, 44], null,
        [35, 149, 1082, 1244, 72], [25, 110, 859, 890, 49], [70, 155, 1754, 905, 82],
        [23, 133, 942, 989, 59], [54, 171, 1612, 1158, 88], [42, 110, 1094, 705, 58],
        [20, 118, 780, 1006, 53], [42, 124, 1151, 812, 68], [76, 148, 1766, 943, 83],
        [64, 152, 1509, 1067, 80], [71, 189, 1784, 1205, 99], [26, 122, 933, 951, 57],
        [31, 108, 961, 776, 53], [89, 188, 2040, 1187, 107], [23, 112, 813, 849, 48],
        [52, 142, 1434, 862, 79], [45, 161, 1485, 1115, 86]
    ]
};

for (const game of Object.keys(otherResults)) {
    otherResults[game].forEach(function (result, index) {
        if (!result) return;
        const [wins, matches, kills, deaths, hoursPlayed] = result;
        players[index].stats.push({ game, mode: gameCatalog[game].mode, period: "Lifetime", wins, matches, kills, deaths, hoursPlayed });
    });
}

function killDeathRatio(stats) {
    if (stats.deaths > 0 && typeof stats.kills === "number") {
        return stats.kills / stats.deaths;
    }
    return null;
}

function getAchievements(stats) {
    const goals = [
        { name: "First win", value: stats.wins, target: 1 },
        { name: "25 wins", value: stats.wins, target: 25 },
        { name: "50 matches", value: stats.matches, target: 50 },
        { name: "1.25 K/D", value: killDeathRatio(stats), target: 1.25 },
        { name: "75 hours", value: stats.hoursPlayed, target: 75 }
    ];
    for (const goal of goals) {
        goal.unlocked = goal.value >= goal.target;
        if (goal.value !== null) goal.value = Number(goal.value.toFixed(2));
    }
    return goals;
}

if (typeof module !== "undefined") {
    module.exports = { players, getAchievements, gameCatalog, playerPlatform };
}

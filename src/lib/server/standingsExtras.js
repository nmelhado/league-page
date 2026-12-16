import { gunzipSync } from 'node:zlib';
import { leagueID } from '$lib/utils/leagueInfo';

const IR_CODES = new Set(['R01', 'R48']);
const CACHE_MS = 10 * 60 * 1000;

let cache = { key: '', at: 0, data: null };

export async function getGamesMissedByRoster() {
    const [nflState, league] = await Promise.all([
        fetchJson('https://api.sleeper.app/v1/state/nfl'),
        fetchJson(`https://api.sleeper.app/v1/league/${leagueID}`)
    ]);

    const regularSeasonLength = Number(league.settings.playoff_week_start) - 1;
    const lastWeek = completedRegularWeeks(nflState, league, regularSeasonLength);
    const season = String(league.season);
    const cacheKey = `${season}:${lastWeek}:expected-points`;
    if (cache.data && cache.key === cacheKey && Date.now() - cache.at < CACHE_MS) {
        return cache.data;
    }

    if (lastWeek < 1) {
        return {};
    }

    const [matchups, injuries, rosterRows, gamesPlayed, healthyProjections, priorPointsPerGame] = await Promise.all([
        fetchMatchups(lastWeek),
        fetchInjuries(season),
        fetchWeeklyRoster(season),
        fetchGamesPlayed(season, lastWeek),
        fetchHealthyProjections(season, league.scoring_settings),
        fetchPriorPointsPerGame(Number(season) - 1, league.scoring_settings)
    ]);

    const data = buildGamesMissed({
        matchups,
        injuries,
        rosterRows,
        gamesPlayed,
        lastWeek,
        healthyProjections,
        priorPointsPerGame
    });
    const missingNames = collectMissingNames(data);
    if (missingNames.size) {
        await fillNamesFromSleeper(data, missingNames);
    }

    cache = { key: cacheKey, at: Date.now(), data };
    return data;
}

function completedRegularWeeks(nflState, league, regularSeasonLength) {
    const nflSeason = String(nflState.league_season || nflState.season);
    const seasonIsOver = league.status === 'post_season'
        || league.status === 'complete'
        || nflState.season_type === 'post'
        || nflState.season_type === 'off'
        || nflSeason !== String(league.season);

    if (seasonIsOver) {
        return regularSeasonLength;
    }

    if (nflState.season_type === 'regular') {
        return Math.min(regularSeasonLength, Math.max(0, Number(nflState.week) - 1));
    }

    return regularSeasonLength;
}

async function fetchMatchups(lastWeek) {
    const responses = await Promise.all(
        Array.from({ length: lastWeek }, (_, index) => (
            fetchJson(`https://api.sleeper.app/v1/league/${leagueID}/matchups/${index + 1}`)
        ))
    );
    return responses;
}

async function fetchInjuries(season) {
    const text = await fetchText(`https://github.com/nflverse/nflverse-data/releases/download/injuries/injuries_${season}.csv`);
    return parseCsvObjects(text, [
        'gsis_id',
        'week',
        'season_type',
        'game_type',
        'team',
        'report_status',
        'full_name',
        'position'
    ]);
}

async function fetchWeeklyRoster(season) {
    const text = await fetchGzip(`https://github.com/nflverse/nflverse-data/releases/download/weekly_rosters/roster_weekly_${season}.csv.gz`);
    return parseCsvObjects(text, [
        'gsis_id',
        'sleeper_id',
        'week',
        'game_type',
        'status_description_abbr',
        'full_name',
        'position',
        'team'
    ]);
}

async function fetchGamesPlayed(season, lastWeek) {
    const text = await fetchGzip('https://github.com/nflverse/nflverse-data/releases/download/schedules/games.csv.gz');
    const games = parseCsvObjects(text, ['season', 'game_type', 'week', 'home_team', 'away_team']);
    const played = new Set();
    for (const game of games) {
        if (game.season !== season || game.game_type !== 'REG') continue;
        const week = Number(game.week);
        if (week < 1 || week > lastWeek) continue;
        played.add(`${game.home_team}-${week}`);
        played.add(`${game.away_team}-${week}`);
    }
    return played;
}

function buildGamesMissed({ matchups, injuries, rosterRows, gamesPlayed, lastWeek, healthyProjections, priorPointsPerGame }) {
    const sleeperByGsis = new Map();
    const metaBySleeper = new Map();
    const missedByGsis = new Map();

    for (const row of rosterRows) {
        if (row.game_type !== 'REG') continue;
        const week = Number(row.week);
        if (week < 1 || week > lastWeek) continue;

        if (row.sleeper_id && row.gsis_id) {
            sleeperByGsis.set(row.gsis_id, row.sleeper_id);
            rememberPlayer(metaBySleeper, row.sleeper_id, {
                name: row.full_name,
                pos: row.position,
                team: row.team,
                week
            });
        }

        if (!IR_CODES.has(row.status_description_abbr)) continue;
        if (!teamPlayed(gamesPlayed, row.team, week)) continue;
        addMiss(missedByGsis, row.gsis_id, week, row, 'IR');
    }

    for (const row of injuries) {
        if (row.season_type !== 'REG' || row.game_type !== 'REG') continue;
        if (row.report_status !== 'Out') continue;
        const week = Number(row.week);
        if (week < 1 || week > lastWeek) continue;
        if (!teamPlayed(gamesPlayed, row.team, week)) continue;
        addMiss(missedByGsis, row.gsis_id, week, row, 'Out');
    }

    const missedBySleeper = new Map();
    for (const [gsisId, weeks] of missedByGsis) {
        const sleeperId = sleeperByGsis.get(gsisId);
        if (!sleeperId) continue;
        missedBySleeper.set(sleeperId, weeks);
    }

    const byRoster = new Map();
    matchups.forEach((weekMatchups, index) => {
        const week = index + 1;
        if (!Array.isArray(weekMatchups)) return;
        for (const matchup of weekMatchups) {
            const rosterId = String(matchup.roster_id);
            if (!byRoster.has(rosterId)) byRoster.set(rosterId, new Map());
            const players = byRoster.get(rosterId);
            for (const playerId of matchup.players || []) {
                if (!playerId || playerId === '0') continue;
                const id = String(playerId);
                let entry = players.get(id);
                if (!entry) {
                    const meta = metaBySleeper.get(id);
                    entry = {
                        id,
                        name: meta?.name || '',
                        pos: meta?.pos || '',
                        team: meta?.team || '',
                        teamWeek: meta?.week || 0,
                        irWeeks: [],
                        outWeeks: []
                    };
                    players.set(id, entry);
                }
                const missed = missedBySleeper.get(id)?.get(week);
                if (!missed) continue;
                const missedWeeks = missed.status === 'IR' ? entry.irWeeks : entry.outWeeks;
                if (missedWeeks.includes(week)) continue;
                missedWeeks.push(week);
                if (missed.team) entry.team = missed.team;
            }
        }
    });

    const result = {};
    for (const [rosterId, players] of byRoster) {
        const list = [...players.values()].map((player) => {
            const games = player.irWeeks.length + player.outWeeks.length;
            const expectation = expectedPointsForMisses(player.id, games, missedBySleeper, healthyProjections, priorPointsPerGame);
            return {
                id: player.id,
                name: displayName(player),
                pos: player.pos || '',
                team: player.team || '',
                games,
                irWeeks: player.irWeeks.sort((a, b) => a - b),
                outWeeks: player.outWeeks.sort((a, b) => a - b),
                expectedPoints: expectation.points,
                baselineSource: expectation.source
            };
        });
        const missed = list.filter((player) => player.games > 0);
        missed.sort((a, b) => b.games - a.games || b.expectedPoints - a.expectedPoints || a.name.localeCompare(b.name));
        result[rosterId] = {
            total: missed.reduce((sum, player) => sum + player.games, 0),
            expectedPoints: round1(missed.reduce((sum, player) => sum + player.expectedPoints, 0)),
            players: missed
        };
    }
    return result;
}

function expectedPointsForMisses(playerId, games, missedBySleeper, healthyProjections, priorPointsPerGame) {
    const missedWeeks = missedBySleeper.get(playerId);
    const samples = (healthyProjections.get(playerId) || []).filter((sample) => !missedWeeks?.has(sample.week));
    if (samples.length) {
        const baseline = samples.reduce((sum, sample) => sum + sample.points, 0) / samples.length;
        return { points: round1(baseline * games), source: 'projection' };
    }
    const prior = priorPointsPerGame.get(playerId) || 0;
    return { points: round1(prior * games), source: prior ? 'prior' : 'none' };
}

function round1(value) {
    return Math.round((value + Number.EPSILON) * 10) / 10;
}

function scoreStats(stats, scoring) {
    let points = 0;
    for (const stat in stats || {}) {
        const value = stats[stat];
        const multiplier = scoring?.[stat];
        if (typeof value !== 'number' || !multiplier) continue;
        points += value * multiplier;
    }
    return points;
}

const PROJECTION_POSITIONS = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF', 'DL', 'LB', 'DB'];

async function fetchHealthyProjections(season, scoring) {
    const weeks = await Promise.all(Array.from({ length: 18 }, (_, index) => (
        fetchJson(projectionUrl(season, index + 1)).catch((err) => {
            console.error(err);
            return [];
        })
    )));
    const healthy = new Map();
    weeks.forEach((players, index) => {
        if (!Array.isArray(players)) return;
        const week = index + 1;
        for (const player of players) {
            const points = scoreStats(player.stats, scoring);
            if (points <= 0) continue;
            const id = String(player.player_id);
            if (!healthy.has(id)) healthy.set(id, []);
            healthy.get(id).push({ week, points });
        }
    });
    return healthy;
}

function projectionUrl(season, week) {
    const positions = PROJECTION_POSITIONS.map((position) => `position[]=${position}`).join('&');
    return `https://api.sleeper.app/projections/nfl/${season}/${week}?season_type=regular&${positions}`;
}

async function fetchPriorPointsPerGame(season, scoring) {
    const weeks = await Promise.all(Array.from({ length: 18 }, (_, index) => (
        fetchJson(`https://api.sleeper.app/v1/stats/nfl/regular/${season}/${index + 1}`).catch((err) => {
            console.error(err);
            return {};
        })
    )));
    const totals = new Map();
    for (const week of weeks) {
        for (const [playerId, stats] of Object.entries(week || {})) {
            if (!stats || typeof stats !== 'object') continue;
            const played = Number(stats.gp) > 0 || Number(stats.gms_active) > 0;
            if (!played) continue;
            const current = totals.get(playerId) || { points: 0, games: 0 };
            current.points += scoreStats(stats, scoring);
            current.games += 1;
            totals.set(playerId, current);
        }
    }
    const pointsPerGame = new Map();
    for (const [playerId, total] of totals) {
        if (total.games > 0) pointsPerGame.set(playerId, total.points / total.games);
    }
    return pointsPerGame;
}

function teamPlayed(gamesPlayed, team, week) {
    return Boolean(team) && gamesPlayed.has(`${team}-${week}`);
}

function addMiss(missedByGsis, gsisId, week, row, reason) {
    if (!gsisId) return;
    if (!missedByGsis.has(gsisId)) missedByGsis.set(gsisId, new Map());
    const weeks = missedByGsis.get(gsisId);
    const previous = weeks.get(week);
    const status = previous?.status === 'IR' || reason === 'IR' ? 'IR' : 'Out';
    weeks.set(week, {
        name: row.full_name || previous?.name || '',
        pos: row.position || previous?.pos || '',
        team: row.team || previous?.team || '',
        status
    });
}

function rememberPlayer(metaBySleeper, sleeperId, info) {
    const previous = metaBySleeper.get(sleeperId);
    if (!previous || info.week >= previous.week) {
        metaBySleeper.set(sleeperId, {
            name: info.name || previous?.name || '',
            pos: info.pos || previous?.pos || '',
            team: info.team || previous?.team || '',
            week: info.week
        });
        return;
    }
    if (!previous.name && info.name) previous.name = info.name;
    if (!previous.pos && info.pos) previous.pos = info.pos;
}

function displayName(player) {
    if (player.name) return player.name;
    if (/^[A-Za-z]{2,3}$/.test(player.id)) return `${player.id.toUpperCase()} Defense`;
    return `Player ${player.id}`;
}

function collectMissingNames(data) {
    const missing = new Set();
    for (const roster of Object.values(data)) {
        for (const player of roster.players) {
            if (player.name.startsWith('Player ')) missing.add(player.id);
        }
    }
    return missing;
}

async function fillNamesFromSleeper(data, missingNames) {
    const players = await fetchJson('https://api.sleeper.app/v1/players/nfl');
    for (const roster of Object.values(data)) {
        for (const player of roster.players) {
            if (!missingNames.has(player.id)) continue;
            const source = players[player.id];
            if (!source) continue;
            const name = `${source.first_name || ''} ${source.last_name || ''}`.trim();
            if (name) player.name = name;
            if (!player.pos && source.position) player.pos = source.position;
            if (!player.team && source.team) player.team = source.team;
        }
        roster.players.sort((a, b) => b.games - a.games || b.expectedPoints - a.expectedPoints || a.name.localeCompare(b.name));
    }
}

async function fetchJson(url) {
    const response = await fetch(url, { headers: { 'user-agent': 'soup-hat-dynasty' } });
    if (!response.ok) {
        throw new Error(`Request failed (${response.status}) for ${url}`);
    }
    return response.json();
}

async function fetchText(url) {
    const response = await fetch(url, { headers: { 'user-agent': 'soup-hat-dynasty' } });
    if (!response.ok) {
        throw new Error(`Request failed (${response.status}) for ${url}`);
    }
    return response.text();
}

async function fetchGzip(url) {
    const response = await fetch(url, { headers: { 'user-agent': 'soup-hat-dynasty' } });
    if (!response.ok) {
        throw new Error(`Request failed (${response.status}) for ${url}`);
    }
    return gunzipSync(Buffer.from(await response.arrayBuffer())).toString('utf8');
}

function parseCsvObjects(text, keep) {
    const rows = parseCsv(text);
    if (!rows.length) return [];
    const header = rows[0];
    if (header[0]?.charCodeAt(0) === 0xfeff) {
        header[0] = header[0].slice(1);
    }
    const indexes = keep.map((name) => header.indexOf(name));
    const objects = [];
    for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        if (row.length === 1 && row[0] === '') continue;
        const object = {};
        for (let column = 0; column < keep.length; column++) {
            object[keep[column]] = row[indexes[column]] ?? '';
        }
        objects.push(object);
    }
    return objects;
}

function parseCsv(text) {
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
        const character = text[i];
        if (inQuotes) {
            if (character === '"') {
                if (text[i + 1] === '"') {
                    field += '"';
                    i++;
                } else {
                    inQuotes = false;
                }
            } else {
                field += character;
            }
            continue;
        }

        if (character === '"') {
            inQuotes = true;
        } else if (character === ',') {
            row.push(field);
            field = '';
        } else if (character === '\n') {
            row.push(field);
            rows.push(row);
            row = [];
            field = '';
        } else if (character !== '\r') {
            field += character;
        }
    }

    if (field.length || row.length) {
        row.push(field);
        rows.push(row);
    }
    return rows;
}

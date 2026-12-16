<script>
    import { leagueName, round } from '$lib/utils/helper';
    import { getTeamFromTeamManagers, getRosterIDFromManagerID, getTeamFromTeamManagersAndManagerID } from '$lib/utils/helperFunctions/universalFunctions';
    import { getLeagueData, getLeagueRecords, getLeagueTransactions, loadPlayers } from '$lib/utils/helper';
    import DataTable, { Head, Body, Row, Cell } from '@smui/data-table';
    import LinearProgress from '@smui/linear-progress';
    import { onMount } from 'svelte';
    import Standing from './Standing.svelte';
    import GamesMissedDialog from './GamesMissedDialog.svelte';
    import TransactionsDialog from './TransactionsDialog.svelte';
    import SortIcon from './SortIcon.svelte';

    export let standingsData, leagueTeamManagersData;

    // Least important to most important (i.e. the most important [usually wins] goes last)
    // Edit this to match your leagues settings
    const sortOrder = ["maxFpts", "fptsAgainst", "fpts", "ties", "wins"];
    let columnOrder = [
        { name: "Status", field: "clinchOrder", title: "Clinched first overall, a bye, a playoff spot, the worst record, or eliminated" },
        { name: "Wins", field: "wins" },
        { name: "Ties", field: "ties" },
        { name: "Loses", field: "losses" },
        { name: "Points For", field: "fpts" },
        { name: "Points Against", field: "fptsAgainst" },
        { name: "Points Difference", field: "ptsDiff" },
        { name: "Max Points For", field: "maxFpts" },
        { name: "Win Streak", field: "streak" },
        { name: "Games Missed", field: "gamesMissed", title: "Regular-season games missed by players who were on IR or ruled Out while on this roster. Bye weeks are not counted." },
        { name: "Transactions", field: "transactions", title: "Trades and waivers this season" }
    ];

    let loading = true;
    let isAllTime = false;
    let standings, year, leagueTeamManagers;
    let leagueData, totals;
    onMount(async () => {
        const asyncStandingsData = await standingsData;              
        leagueTeamManagers = await leagueTeamManagersData;
        const leagueRecords = await getLeagueRecords(false);
        const leagueTransactions = await getLeagueTransactions(false);
        try {
            const loadedPlayers = await loadPlayers();
            players = loadedPlayers?.players ?? {};
        } catch (err) {
            console.error(err);
        }

        leagueData = {
            ...leagueRecords,
            leagueTransactions
        };

        if(!asyncStandingsData) {  
            isAllTime = true;
            columnOrder = [
                { name: "Win %", field: "winPercentage" },
                { name: "Wins", field: "wins" },
                { name: "Ties", field: "ties" },
                { name: "Loses", field: "losses" },
                { name: "Points For", field: "fpts" },
                { name: "Points Against", field: "fptsAgainst" },
                { name: "Points Difference", field: "ptsDiff" },
                { name: "Points Per Game", field: "ppg" },
                { name: "Potential Points", field: "potentialPoints" },
                { name: "Lineup IQ", field: "lineupIQ" },
                { name: "Trades", field: "trades" },
                { name: "Waivers", field: "waivers" }
            ];
            allTimeRows = aggregateAllTimeStandings(leagueData);
            sortField = 'wins';
            sortDirection = 'desc';
            applySort();
            loading = false;
            return;
        }

        const {standingsInfo, yearData} = asyncStandingsData;
        year = yearData;

        const allTransactions = Array.isArray(leagueTransactions?.transactions) ? leagueTransactions.transactions : [];
        seasonTransactions = allTransactions.filter((transaction) => String(transaction.season) === String(year));

        let finalStandings = Object.keys(standingsInfo).map((key) => standingsInfo[key]);
        for (const standing of finalStandings) {
            standing.transactions = seasonTransactions.filter((transaction) => (
                (transaction.rosters || []).some((id) => String(id) === String(standing.rosterID))
            )).length;
        }

        for(const sortType of sortOrder) {
            if(!finalStandings[0][sortType] && finalStandings[0][sortType] != 0) {
                continue;
            }
            finalStandings = [...finalStandings].sort((a,b) => b[sortType] - a[sortType]);
        }

        standings = finalStandings;
        sortField = 'wins';
        sortDirection = 'desc';
        applySort();
        standings.forEach((standing, index) => {
            standing.rank = index + 1;
        });
        const league = await getLeagueData();
        assignClinch(standings, {
            playoffTeams: Number(league?.settings?.playoff_teams) || 6,
            seasonLength: Number(league?.settings?.playoff_week_start) - 1,
            seasonOver: league?.status === 'post_season' || league?.status === 'complete'
        });
        loading = false;
    })

    function aggregateAllTimeStandings(records) {
        const allTimeStandings = {};
        const leagueManagerRecords = records.regularSeasonData.leagueManagerRecords;

        Object.entries(leagueManagerRecords).forEach(([teamId, record]) => {
            if (!allTimeStandings[teamId]) {
                allTimeStandings[teamId] = {
                    managerID: teamId,
                    winPercentage: 0,
                    wins: 0,
                    ties: 0,
                    losses: 0,
                    fpts: 0,
                    fptsAgainst: 0,
                    ptsDiff: 0,
                    ppg: 0,
                    potentialPoints: 0,
                    lineupIQ: 0,
                    trades: 0,
                    waivers: 0
                };
            }

            allTimeStandings[teamId].winPercentage = round((record.wins + (record.ties * 0.5)) / (record.wins + record.ties + record.losses) * 100) + '%';
            allTimeStandings[teamId].wins += record.wins;
            allTimeStandings[teamId].ties += record.ties;
            allTimeStandings[teamId].losses += record.losses;
            allTimeStandings[teamId].fpts += round(record.fptsFor);
            allTimeStandings[teamId].fptsAgainst += round(record.fptsAgainst);
            allTimeStandings[teamId].ptsDiff += round(record.fptsFor - record.fptsAgainst);
            allTimeStandings[teamId].ppg = round(record.fptsFor / (record.wins + record.ties + record.losses));
            allTimeStandings[teamId].potentialPoints = round(record.potentialPoints);
            allTimeStandings[teamId].lineupIQ = round((record.fptsFor / record.potentialPoints) * 100) + '%';
        });
        
        const leagueTransactionsTotals = records.leagueTransactions?.totals?.allTime ?? {};

        Object.entries(leagueTransactionsTotals).forEach(([teamId, record]) => {
            if (!allTimeStandings[teamId]) return;
            allTimeStandings[teamId].trades = record.trade ?? 0;
            allTimeStandings[teamId].waivers = record.waiver ?? 0;
        });

        return Object.values(allTimeStandings).sort((a, b) => b.wins - a.wins);
    }

    let missedOpen = false;
    let missedTeam = null;
    let missedStanding = null;
    let transactionsOpen = false;
    let transactionTeam = null;
    let transactionRosterID = null;
    let seasonTransactions = [];
    let players = {};
    let allTimeRows = [];
    let sortField = 'wins';
    let sortDirection = 'desc';

    const tieBreakers = ['wins', 'ties', 'fpts', 'fptsAgainst', 'maxFpts'];

    function teamName(standing) {
        if (standing.managerID) {
            return getTeamFromTeamManagersAndManagerID(leagueTeamManagers, standing.managerID)?.name || '';
        }
        return getTeamFromTeamManagers(leagueTeamManagers, standing.rosterID)?.name || '';
    }

    function sortValue(standing, field) {
        if (field === 'team') return teamName(standing).toLowerCase();
        if (field === 'streak') return streakRank(standing.streak);
        const value = standing[field];
        if (typeof value === 'number') return value;
        if (typeof value === 'string') {
            const numeric = Number(value.replace('%', ''));
            if (value.trim() !== '' && !Number.isNaN(numeric)) return numeric;
        }
        return value ?? '';
    }

    function streakRank(streak) {
        if (typeof streak === 'number') return streak;
        const text = String(streak ?? '');
        const winLoss = text.match(/(\d+)\s*([WL])|([WL])\s*(\d+)/i);
        if (!winLoss) {
            const numeric = Number(text);
            return Number.isNaN(numeric) ? 0 : numeric;
        }
        const count = Number(winLoss[1] || winLoss[4]);
        const type = (winLoss[2] || winLoss[3] || '').toUpperCase();
        return type === 'L' ? -count : count;
    }

    function compareStandings(a, b) {
        const fields = sortField === 'team'
            ? ['team', 'wins']
            : [sortField, ...tieBreakers.filter((field) => field !== sortField)];
        for (let index = 0; index < fields.length; index++) {
            const direction = index === 0 ? sortDirection : (fields[index] === 'team' ? 'asc' : 'desc');
            const left = sortValue(a, fields[index]);
            const right = sortValue(b, fields[index]);
            if (left < right) return direction === 'asc' ? -1 : 1;
            if (left > right) return direction === 'asc' ? 1 : -1;
        }
        return 0;
    }

    function applySort() {
        if (isAllTime) {
            if (!allTimeRows?.length) return;
            allTimeRows = [...allTimeRows].sort(compareStandings);
            return;
        }
        if (!standings?.length) return;
        standings = [...standings].sort(compareStandings);
    }

    function setSort(field) {
        if (sortField === field) {
            sortDirection = sortDirection === 'asc' ? 'desc' : 'asc';
        } else {
            sortField = field;
            sortDirection = field === 'team' || field === 'rank' || field === 'clinchOrder' ? 'asc' : 'desc';
        }
        applySort();
    }

    function byeSpots(playoffTeams) {
        let bracketSize = 1;
        while (bracketSize < playoffTeams) bracketSize *= 2;
        return bracketSize - playoffTeams;
    }

    function gamesLeft(standing, seasonLength, seasonOver) {
        if (seasonOver || !Number.isFinite(seasonLength)) return 0;
        const played = (standing.wins || 0) + (standing.losses || 0) + (standing.ties || 0);
        return Math.max(0, seasonLength - played);
    }

    function assignClinch(rows, { playoffTeams, seasonLength, seasonOver }) {
        const byes = byeSpots(playoffTeams);
        const labels = {
            first: 'Clinched 1st',
            bye: 'Clinched bye',
            playoff: 'Playoffs',
            worst: 'Worst record',
            eliminated: 'Eliminated'
        };
        const titles = {
            first: 'Clinched first overall',
            bye: 'Clinched a first-round bye',
            playoff: 'Clinched a playoff spot',
            worst: 'Clinched the worst record',
            eliminated: 'Eliminated from the playoffs'
        };
        const order = { first: 1, bye: 2, playoff: 3, eliminated: 4, worst: 5 };

        for (const team of rows) {
            const remaining = gamesLeft(team, seasonLength, seasonOver);
            const others = rows.filter((other) => other !== team);
            let status = null;

            if (remaining === 0) {
                if (team.rank === 1) status = 'first';
                else if (byes > 0 && team.rank <= byes) status = 'bye';
                else if (team.rank <= playoffTeams) status = 'playoff';
                else if (team.rank === rows.length) status = 'worst';
                else status = 'eliminated';
            } else {
                const maxWins = team.wins + remaining;
                const canFinishAhead = others.filter((other) => other.wins + gamesLeft(other, seasonLength, false) >= team.wins).length;
                const lockedAhead = others.filter((other) => other.wins > maxWins).length;
                if (canFinishAhead === 0) status = 'first';
                else if (byes > 0 && canFinishAhead < byes) status = 'bye';
                else if (canFinishAhead < playoffTeams) status = 'playoff';
                else if (lockedAhead === others.length) status = 'worst';
                else if (lockedAhead >= playoffTeams) status = 'eliminated';
            }

            team.clinch = status;
            team.clinchLabel = status ? labels[status] : '';
            team.clinchTitle = status ? titles[status] : '';
            team.clinchOrder = status ? order[status] : 3.5;
        }
    }

    function rosterTransactions(rosterID) {
        return seasonTransactions.filter((transaction) => (
            (transaction.rosters || []).some((id) => String(id) === String(rosterID))
        ));
    }

    function openGamesMissed(standing) {
        missedStanding = standing;
        missedTeam = getTeamFromTeamManagers(leagueTeamManagers, standing.rosterID);
        missedOpen = true;
    }

    function closeGamesMissed() {
        missedOpen = false;
    }

    function openTransactions(standing) {
        transactionRosterID = standing.rosterID;
        transactionTeam = getTeamFromTeamManagers(leagueTeamManagers, standing.rosterID);
        transactionsOpen = true;
    }

    function closeTransactions() {
        transactionsOpen = false;
    }

    let innerWidth;
</script>

<svelte:window bind:innerWidth={innerWidth} />

<style>
    .loading {
        display: block;
        width: 85%;
        max-width: 500px;
        margin: 80px auto;
    }

    :global(.center) {
        text-align: center;
    }

    :global(.wrappable) {
        white-space: normal;
        line-height: 1.2em;
    }

    h1 {
        font-family: var(--font-display);
        font-size: clamp(1.8rem, 4vw, 2.6rem);
        line-height: 1.1;
        letter-spacing: -0.03em;
        margin: 2rem auto 1.5rem;
        max-width: 1100px;
        padding: 0 1rem;
        color: var(--chalk);
    }

    .standingsTable {
        width: min(1120px, 100%);
        max-width: 100%;
        box-sizing: border-box;
        margin: 0.5em auto 5em;
        padding: 0 1rem;
    }

    :global(.standingsTable .mdc-data-table__table-container) {
        overflow-x: auto;
        max-width: 100%;
        scrollbar-width: thin;
        scrollbar-color: var(--copper) var(--field);
    }

    :global(.standingsTable .mdc-data-table__table-container::-webkit-scrollbar) {
        height: 10px;
        width: 10px;
    }

    :global(.standingsTable .mdc-data-table__table-container::-webkit-scrollbar-track) {
        background: var(--field);
        border-radius: 999px;
    }

    :global(.standingsTable .mdc-data-table__table-container::-webkit-scrollbar-thumb) {
        background: var(--copper);
        border: 2px solid var(--field);
        border-radius: 999px;
    }

    :global(.standingsTable .mdc-data-table__table-container::-webkit-scrollbar-thumb:hover) {
        background: var(--copper-bright);
    }

    :global(.standingsTable .mdc-data-table__table) {
        width: 100%;
        min-width: 0;
        table-layout: fixed;
        white-space: normal;
    }

    :global(.standingsTable .rankCol) {
        width: 3.4rem;
    }

    :global(.standingsTable .teamCol) {
        width: 9rem;
    }

    :global(.standingsTable .statusCol) {
        width: 6.9rem;
    }

    :global(.standingsTable .mdc-data-table) {
	    display: block;
	    width: 100%;
	    max-width: 100%;
	    background-color: var(--panel) !important;
        border: 1px solid rgba(232, 228, 217, 0.08) !important;
    }    

    :global(.standingsTable .mdc-data-table__header-cell) {
	    background-color: var(--panel) !important;
        text-align: center;
        color: var(--copper) !important;
        font-family: var(--font-display) !important;
        letter-spacing: 0.03em !important;
        text-transform: uppercase !important;
        font-size: 0.7rem !important;
        padding: 8px 4px !important;
        white-space: normal !important;
    }

    :global(.standingsTable .mdc-data-table__cell) {
        text-align: center;
        color: var(--chalk) !important;
        padding: 8px 4px !important;
        white-space: normal !important;
    }

    .sortButton {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.2rem;
        width: 100%;
        min-width: 0;
        max-width: 100%;
        background: none;
        border: 0;
        padding: 0;
        color: inherit;
        font: inherit;
        letter-spacing: inherit;
        text-transform: inherit;
        cursor: pointer;
    }

    .sortButton.active {
        color: var(--chalk);
    }

    .sortLabel {
        min-width: 0;
        white-space: normal;
        line-height: 1.2;
    }
</style>

<h1>{year ?? ''} {leagueName} Standings</h1>

{#if loading}
	<div class="loading">
		<p>Loading Standings...</p>
		<LinearProgress indeterminate />
	</div>
{:else}
	<div class="standingsTable">
		<DataTable table$aria-label="League Standings">
			<Head>
				<Row>
					{#if !isAllTime}
						<Cell class="center rankCol">
							<button
								type="button"
								class="sortButton"
								class:active={sortField === 'rank'}
								title="Place in the standings, using wins and the league tiebreakers"
								aria-label="Sort by rank"
								onclick={() => setSort('rank')}
							>
								<span class="sortLabel">Rank</span>
								<SortIcon active={sortField === 'rank'} direction={sortDirection} />
							</button>
						</Cell>
					{/if}
					<Cell class="center teamCol">
						<button
							type="button"
							class="sortButton"
							class:active={sortField === 'team'}
							title="Sort by team"
							aria-label="Sort by team"
							onclick={() => setSort('team')}
						>
							<span class="sortLabel">Team</span>
							<SortIcon active={sortField === 'team'} direction={sortDirection} />
						</button>
					</Cell>
					{#each columnOrder as column}
						<Cell class="center wrappable {column.field === 'clinchOrder' ? 'statusCol' : ''}">
							<button
								type="button"
								class="sortButton"
								class:active={sortField === column.field}
								title={column.title || `Sort by ${column.name}`}
								aria-label={`Sort by ${column.name}`}
								onclick={() => setSort(column.field)}
							>
								<span class="sortLabel">{column.name}</span>
								<SortIcon active={sortField === column.field} direction={sortDirection} />
							</button>
						</Cell>
					{/each}
				</Row>
			</Head>
			<Body>
				{#if isAllTime}
					{#each allTimeRows as standing}
						<Standing
							{columnOrder}
							{standing}
							{leagueTeamManagers}
							team={getTeamFromTeamManagersAndManagerID(leagueTeamManagers, standing.managerID)}
							{isAllTime}
						/>
					{/each}
				{:else}
					{#each standings as standing}
						<Standing
							{columnOrder}
							{standing}
							{leagueTeamManagers}
							team={getTeamFromTeamManagers(leagueTeamManagers, standing.rosterID)}
							{isAllTime}
							onGamesMissed={openGamesMissed}
							onTransactions={openTransactions}
						/>
					{/each}
				{/if}
			</Body>
		</DataTable>
	</div>
	<GamesMissedDialog
		open={missedOpen}
		team={missedTeam}
		standing={missedStanding}
		onClose={closeGamesMissed}
	/>
	<TransactionsDialog
		open={transactionsOpen}
		team={transactionTeam}
		rosterID={transactionRosterID}
		transactions={transactionRosterID == null ? [] : rosterTransactions(transactionRosterID)}
		{players}
		{leagueTeamManagers}
		onClose={closeTransactions}
	/>
{/if}


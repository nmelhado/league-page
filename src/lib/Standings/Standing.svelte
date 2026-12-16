<script>
    import { gotoManager } from '$lib/utils/helper';
  	import { Row, Cell } from '@smui/data-table';

    export let columnOrder, team, standing, leagueTeamManagers, isAllTime;
    export let onGamesMissed = null;
    export let onTransactions = null;

    const pointFields = ['fpts', 'fptsAgainst', 'ptsDiff', 'maxFpts'];

    function formatPoints(value) {
        const num = Number(value);
        if (!Number.isFinite(num)) return value ?? '';
        return num.toFixed(2);
    }
</script>

<style>
    .clickable {
        cursor: pointer;
    }
	
	.teamAvatar {
		vertical-align: middle;
		border-radius: 50%;
		height: 40px;
        margin-top: 5px;
		margin-right: 15px;
		border: 0.25px solid #777;
	}

    :global(.contrastRow) {
        background-color: var(--lightBlue);
    }

    .team {
        text-align: center;
    }

    :global(.rank) {
        color: var(--copper-bright, var(--copper)) !important;
        font-family: var(--font-display);
        font-size: 1.05rem;
    }

    .detailButton {
        background: none;
        border: 0;
        margin: 0;
        padding: 0;
        color: var(--copper-bright, var(--copper));
        font: inherit;
        cursor: pointer;
        text-decoration: underline;
        text-underline-offset: 3px;
    }

    .detailButton:hover,
    .detailButton:focus-visible {
        color: var(--chalk);
    }
</style>

<Row class="contrastRow">
    {#if standing.rank != null}
        <Cell class="center rank">{standing.rank}</Cell>
    {/if}
    <Cell class="">
        <div class="clickable team" onclick={() => gotoManager({leagueTeamManagers, rosterID: standing.rosterID})}>
            <img alt="team avatar" class="teamAvatar clickable" src="{team.avatar}" />
            <div>
                {team.name}
            </div>
        </div>
    </Cell>   
    {#each columnOrder as column}
        <Cell class="center">
            {#if column.field === 'gamesMissed' && standing.gamesMissed != null}
                <button
                    type="button"
                    class="detailButton"
                    aria-haspopup="dialog"
                    aria-label={`${standing.gamesMissed} games missed for ${team?.name ?? 'team'}. Show players.`}
                    onclick={() => onGamesMissed?.(standing)}
                >
                    {standing.gamesMissed}
                </button>
            {:else if column.field === 'gamesMissed'}
                —
            {:else if column.field === 'transactions' && standing.transactions != null}
                <button
                    type="button"
                    class="detailButton"
                    aria-haspopup="dialog"
                    aria-label={`${standing.transactions} transactions for ${team?.name ?? 'team'}. Show transactions.`}
                    onclick={() => onTransactions?.(standing)}
                >
                    {standing.transactions}
                </button>
            {:else if pointFields.includes(column.field)}
                {formatPoints(standing[column.field])}
            {:else}
                {standing[column.field]}
            {/if}
        </Cell>
    {/each}
</Row>
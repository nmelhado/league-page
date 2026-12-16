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
		height: 32px;
		width: 32px;
		object-fit: cover;
        margin-top: 2px;
		margin-right: 8px;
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

    .clinch {
        display: inline-block;
        padding: 0.12rem 0.45rem;
        border-radius: 999px;
        font-size: 0.72rem;
        letter-spacing: 0.02em;
        line-height: 1.3;
        white-space: nowrap;
    }

    .clinch.first,
    .clinch.bye {
        color: #0c1210;
        background: var(--copper-bright, var(--copper));
    }

    .clinch.playoff {
        color: var(--chalk);
        border: 1px solid var(--sage, #8a9a7b);
    }

    .clinch.eliminated {
        color: #e7a2a2;
    }

    .clinch.worst {
        color: var(--mist, #a8b5a8);
        border: 1px solid rgba(168, 181, 168, 0.45);
    }
</style>

<Row class="contrastRow">
    {#if standing.rank != null}
        <Cell class="center rank rankCol">{standing.rank}</Cell>
    {/if}
    <Cell class="teamCol">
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
            {:else if column.field === 'clinchOrder'}
                {#if standing.clinchLabel}
                    <span class="clinch {standing.clinch}" title={standing.clinchTitle}>{standing.clinchLabel}</span>
                {:else}
                    —
                {/if}
            {:else if pointFields.includes(column.field)}
                {formatPoints(standing[column.field])}
            {:else}
                {standing[column.field]}
            {/if}
        </Cell>
    {/each}
</Row>
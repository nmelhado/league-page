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

    .teamName {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.28rem;
    }

    .clinchIcon {
        display: inline-flex;
        flex: none;
        line-height: 0;
    }
</style>

<Row class="contrastRow">
    {#if standing.rank != null}
        <Cell class="center rank rankCol">{standing.rank}</Cell>
    {/if}
    <Cell class="teamCol">
        <div class="clickable team" onclick={() => gotoManager({leagueTeamManagers, rosterID: standing.rosterID})}>
            <img alt="team avatar" class="teamAvatar clickable" src="{team.avatar}" />
            <div class="teamName">
                <span>{team.name}</span>
                {#if standing.clinch}
                    <span class="clinchIcon" title={standing.clinchTitle} aria-label={standing.clinchTitle} role="img">
                        {#if standing.clinch === 'first'}
                            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="8" fill="#e0a354"/><text x="8" y="11.6" text-anchor="middle" font-size="10" font-family="sans-serif" font-weight="700" fill="#0c1210">1</text></svg>
                        {:else if standing.clinch === 'bye'}
                            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="8" fill="#c4843c"/><path d="M8 3.2l1.15 2.5 2.7.3-2 1.85.55 2.65L8 9.2l-2.4 1.3.55-2.65-2-1.85 2.7-.3z" fill="#0c1210"/></svg>
                        {:else if standing.clinch === 'playoff'}
                            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="8" fill="#8a9a7b"/><path d="M4.4 8.2l2.2 2.2 4.9-5" fill="none" stroke="#0c1210" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>
                        {:else if standing.clinch === 'eliminated'}
                            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="none" stroke="#e7a2a2" stroke-width="1.4"/><path d="M5.2 5.2l5.6 5.6M10.8 5.2l-5.6 5.6" fill="none" stroke="#e7a2a2" stroke-width="1.5" stroke-linecap="round"/></svg>
                        {:else if standing.clinch === 'worst'}
                            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="none" stroke="#a8b5a8" stroke-width="1.4"/><path d="M8 3.6v6M5.3 7.6L8 11.2l2.7-3.6" fill="none" stroke="#a8b5a8" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
                        {/if}
                    </span>
                {/if}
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
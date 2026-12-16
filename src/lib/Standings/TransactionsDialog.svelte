<script>
    import { getTeamFromTeamManagers } from '$lib/utils/helperFunctions/universalFunctions';

    export let open = false;
    export let team = null;
    export let rosterID = null;
    export let transactions = [];
    export let players = {};
    export let leagueTeamManagers = null;
    export let onClose = () => {};

    let dialogEl;

    function syncDialog(isOpen) {
        if (!dialogEl) return;
        if (isOpen && !dialogEl.open) {
            dialogEl.showModal();
            dialogEl.querySelector('.closeButton')?.focus();
        } else if (!isOpen && dialogEl.open) {
            dialogEl.close();
        }
    }

    $: syncDialog(open);

    function handleClose() {
        if (open) onClose();
    }

    function handleClick(event) {
        if (event.target === dialogEl) onClose();
    }

    function playerLabel(id) {
        const player = players?.[id];
        if (!player) return `Player ${id}`;
        const name = `${player.fn || ''} ${player.ln || ''}`.trim();
        return name || `Player ${id}`;
    }

    function ordinal(round) {
        const num = Number(round);
        const mod100 = num % 100;
        if (mod100 >= 11 && mod100 <= 13) return `${num}th`;
        switch (num % 10) {
            case 1: return `${num}st`;
            case 2: return `${num}nd`;
            case 3: return `${num}rd`;
            default: return `${num}th`;
        }
    }

    function assetLabel(cell) {
        if (!cell || cell === 'origin') return '';
        if (cell.player) {
            const name = playerLabel(cell.player);
            if (cell.type === 'Added' && cell.bid) return `${name} ($${cell.bid})`;
            return name;
        }
        if (cell.pick) {
            let text = `${cell.pick.season} ${ordinal(cell.pick.round)}`;
            if (cell.pick.original_owner && leagueTeamManagers) {
                const owner = getTeamFromTeamManagers(leagueTeamManagers, cell.pick.original_owner, cell.pick.season);
                if (owner?.name) text += ` (${owner.name})`;
            }
            return text;
        }
        if (cell.budget) return `$${cell.budget.amount} FAAB`;
        return '';
    }

    function summarize(transaction) {
        const index = (transaction.rosters || []).findIndex((id) => String(id) === String(rosterID));
        const added = [];
        const dropped = [];
        for (const move of transaction.moves || []) {
            const cell = move?.[index];
            if (!cell) continue;
            if (cell === 'origin') {
                const other = move.find((item) => item && item !== 'origin');
                const label = assetLabel(other);
                if (label) dropped.push(label);
            } else if (cell.type === 'Dropped') {
                const label = assetLabel(cell);
                if (label) dropped.push(label);
            } else {
                const label = assetLabel(cell);
                if (label) added.push(label);
            }
        }
        const partners = (transaction.rosters || [])
            .filter((id) => String(id) !== String(rosterID))
            .map((id) => getTeamFromTeamManagers(leagueTeamManagers, id, transaction.season)?.name)
            .filter(Boolean);
        return { added, dropped, partners };
    }
</script>

<dialog
    bind:this={dialogEl}
    class="transactionsDialog"
    aria-labelledby="transactions-title"
    onclose={handleClose}
    onclick={handleClick}
>
    <div class="dialogHeader">
        <div>
            <h2 id="transactions-title">{team?.name ?? 'Team'} transactions</h2>
            <p>{transactions.length} trades and waivers this season.</p>
        </div>
        <button type="button" class="closeButton" onclick={onClose}>Close</button>
    </div>

    {#if transactions.length}
        <div class="list">
            {#each transactions as transaction (transaction.id)}
                {@const summary = summarize(transaction)}
                <article>
                    <div class="meta">
                        <span class="type">{transaction.type === 'trade' ? 'Trade' : 'Waiver'}</span>
                        <span class="date">{transaction.date}</span>
                    </div>
                    {#if transaction.type === 'trade' && summary.partners.length}
                        <p>With {summary.partners.join(', ')}</p>
                    {/if}
                    {#if summary.added.length}
                        <p><span class="action">{transaction.type === 'trade' ? 'Received' : 'Added'}</span> {summary.added.join(', ')}</p>
                    {/if}
                    {#if summary.dropped.length}
                        <p><span class="action">{transaction.type === 'trade' ? 'Sent' : 'Dropped'}</span> {summary.dropped.join(', ')}</p>
                    {/if}
                </article>
            {/each}
        </div>
    {:else}
        <p class="empty">No trades or waivers this season.</p>
    {/if}
</dialog>

<style>
    .transactionsDialog {
        width: min(640px, calc(100vw - 2rem));
        max-height: min(80vh, 760px);
        margin: auto;
        padding: 0;
        border: 1px solid rgba(232, 228, 217, 0.16);
        border-radius: 12px;
        background: var(--panel);
        color: var(--chalk);
        box-shadow: 0 20px 60px rgba(0, 0, 0, 0.45);
        overflow: auto;
    }

    .transactionsDialog::backdrop {
        background: rgba(8, 10, 14, 0.72);
    }

    .dialogHeader {
        display: flex;
        justify-content: space-between;
        gap: 1rem;
        align-items: flex-start;
        position: sticky;
        top: 0;
        z-index: 1;
        padding: 1.25rem 1.25rem 0.75rem;
        background: var(--panel);
        border-bottom: 1px solid rgba(232, 228, 217, 0.08);
    }

    h2 {
        margin: 0 0 0.35rem;
        font-family: var(--font-display);
        font-size: 1.35rem;
        letter-spacing: -0.03em;
        line-height: 1.15;
    }

    p {
        margin: 0.2rem 0 0;
        line-height: 1.4;
    }

    .dialogHeader p,
    .date {
        color: rgba(232, 228, 217, 0.78);
        font-size: 0.92rem;
    }

    .closeButton {
        flex: none;
        border: 1px solid var(--copper);
        background: transparent;
        color: var(--copper-bright, var(--copper));
        border-radius: 999px;
        padding: 0.35rem 0.8rem;
        cursor: pointer;
        font: inherit;
    }

    .closeButton:hover,
    .closeButton:focus-visible {
        color: var(--chalk);
        border-color: var(--chalk);
    }

    .list {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
        padding: 1rem 1.25rem 1.25rem;
    }

    article {
        padding-bottom: 0.75rem;
        border-bottom: 1px solid rgba(232, 228, 217, 0.08);
    }

    .meta {
        display: flex;
        justify-content: space-between;
        gap: 1rem;
        align-items: baseline;
    }

    .type {
        color: var(--copper);
        font-family: var(--font-display);
        letter-spacing: 0.04em;
        text-transform: uppercase;
        font-size: 0.8rem;
    }

    .action {
        color: var(--copper-bright, var(--copper));
    }

    .empty {
        padding: 0.5rem 1.25rem 1.25rem;
    }
</style>

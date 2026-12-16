<script>
    export let open = false;
    export let team = null;
    export let standing = null;
    export let onClose = () => {};

    let dialogEl;

    function formatWeeks(weeks) {
        if (!weeks?.length) return '—';
        const ranges = [];
        let start = weeks[0];
        let previous = weeks[0];
        for (let index = 1; index <= weeks.length; index++) {
            const week = weeks[index];
            if (week === previous + 1) {
                previous = week;
                continue;
            }
            ranges.push(start === previous ? `${start}` : `${start}–${previous}`);
            start = week;
            previous = week;
        }
        return ranges.join(', ');
    }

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

    $: players = (standing?.gamesMissedPlayers ?? []).filter((player) => player.games > 0);
    $: expectedTotal = standing?.gamesMissedExpected ?? players.reduce((sum, player) => sum + (Number(player.expectedPoints) || 0), 0);

    function formatExpected(value) {
        const num = Number(value);
        if (!Number.isFinite(num)) return '—';
        return num.toFixed(1);
    }
</script>

<dialog
    bind:this={dialogEl}
    class="gamesMissedDialog"
    aria-labelledby="games-missed-title"
    onclose={handleClose}
    onclick={handleClick}
>
    <div class="dialogHeader">
        <div>
            <h2 id="games-missed-title">{team?.name ?? 'Team'} games missed</h2>
            <p>
                {standing?.gamesMissed ?? 0} regular-season games, {formatExpected(expectedTotal)} expected points.
                Each miss uses the player’s average projection from weeks they were expected to play.
                Players with no healthy projection use last season’s points per game.
                Bye weeks are not counted.
            </p>
        </div>
        <button type="button" class="closeButton" onclick={onClose}>Close</button>
    </div>

    {#if players.length}
        <div class="tableWrap">
            <table>
                <thead>
                    <tr>
                        <th class="player">Player</th>
                        <th>Pos</th>
                        <th>NFL</th>
                        <th>Games</th>
                        <th title="Expected fantasy points missed, using this league's scoring">Expected</th>
                        <th class="weeks ir">IR</th>
                        <th class="weeks out">Out</th>
                    </tr>
                </thead>
                <tbody>
                    {#each players as player}
                        <tr>
                            <td class="player">{player.name}</td>
                            <td>{player.pos}</td>
                            <td>{player.team}</td>
                            <td>{player.games}</td>
                            <td title={player.baselineSource === 'prior' ? 'Based on last season points per game' : 'Based on this season projections from weeks they were expected to play'}>{formatExpected(player.expectedPoints)}</td>
                            <td class="weeks ir">{formatWeeks(player.irWeeks)}</td>
                            <td class="weeks out">{formatWeeks(player.outWeeks)}</td>
                        </tr>
                    {/each}
                </tbody>
            </table>
        </div>
    {:else}
        <p class="empty">No players missed a game while on this roster.</p>
    {/if}
</dialog>

<style>
    .gamesMissedDialog {
        width: min(920px, calc(100vw - 2rem));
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

    .gamesMissedDialog::backdrop {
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
        margin: 0;
        color: rgba(232, 228, 217, 0.78);
        line-height: 1.4;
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

    .tableWrap {
        padding: 0.25rem 1.25rem 1.25rem;
    }

    table {
        width: 100%;
        border-collapse: collapse;
    }

    th {
        text-align: center;
        color: var(--copper);
        font-family: var(--font-display);
        font-size: 0.75rem;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        padding: 0.7rem 0.4rem;
    }

    td {
        text-align: center;
        padding: 0.55rem 0.4rem;
        border-top: 1px solid rgba(232, 228, 217, 0.08);
    }

    .player {
        text-align: left;
    }

    .weeks {
        text-align: left;
        white-space: normal;
    }

    .ir {
        color: #e7a2a2;
    }

    .out {
        color: #e3c27a;
    }

    .empty {
        padding: 0.5rem 1.25rem 1.25rem;
    }
</style>

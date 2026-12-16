<script>
    export let active = false;
    export let direction = 'desc';
</script>

<span class="icon" class:active aria-hidden="true">
    {#if active && direction === 'asc'}
        <svg viewBox="0 0 12 8" width="12" height="8"><path d="M6 0 L12 8 H0 Z" fill="currentColor" /></svg>
    {:else if active}
        <svg viewBox="0 0 12 8" width="12" height="8"><path d="M0 0 H12 L6 8 Z" fill="currentColor" /></svg>
    {:else}
        <svg viewBox="0 0 12 14" width="12" height="14">
            <path d="M6 0 L10 5 H2 Z" fill="currentColor" />
            <path d="M2 9 H10 L6 14 Z" fill="currentColor" />
        </svg>
    {/if}
</span>

<style>
    .icon {
        display: inline-flex;
        flex: none;
        opacity: 0.4;
    }

    .icon.active {
        opacity: 1;
    }
</style>

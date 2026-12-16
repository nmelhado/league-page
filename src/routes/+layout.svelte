<!-- __layout.svelte -->
<script>
	import { Nav, Footer } from '$lib/components';
	import { dev } from '$app/environment';
	import { injectAnalytics } from '@vercel/analytics/sveltekit';

	injectAnalytics({ mode: dev ? 'development' : 'production' });
</script>

<style>
	main {
		position: relative;
		min-height: 100vh;
		display: flex;
		flex-direction: column;
	}

	.content {
		flex: 1 0 auto;
		min-width: 0;
		width: 100%;
	}

	:global(html),
	:global(dialog) {
		scrollbar-width: thin;
		scrollbar-color: var(--copper) var(--field);
	}

	:global(html::-webkit-scrollbar),
	:global(dialog::-webkit-scrollbar) {
		width: 10px;
		height: 10px;
	}

	:global(html::-webkit-scrollbar-track),
	:global(dialog::-webkit-scrollbar-track) {
		background: var(--field);
	}

	:global(html::-webkit-scrollbar-thumb),
	:global(dialog::-webkit-scrollbar-thumb) {
		background: var(--copper);
		border: 2px solid var(--field);
		border-radius: 999px;
	}

	:global(html::-webkit-scrollbar-thumb:hover),
	:global(dialog::-webkit-scrollbar-thumb:hover) {
		background: var(--copper-bright);
	}
</style>

<main>
	<Nav />
	<div class="content">
		<slot />
	</div>
	<Footer />
</main>

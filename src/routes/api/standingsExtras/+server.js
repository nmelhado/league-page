import { json } from '@sveltejs/kit';
import { getGamesMissedByRoster } from '$lib/server/standingsExtras';

export async function GET() {
    try {
        const gamesMissed = await getGamesMissedByRoster();
        return json({ gamesMissed });
    } catch (err) {
        console.error(err);
        return json({ gamesMissed: null }, { status: 500 });
    }
}

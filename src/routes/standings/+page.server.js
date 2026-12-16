import { getLeagueStandings, getLeagueTeamManagers } from '$lib/utils/helper';
import { getGamesMissedByRoster } from '$lib/server/standingsExtras';

export const config = {
    maxDuration: 60
};

export async function load() {
    let gamesMissed = null;
    try {
        gamesMissed = await getGamesMissedByRoster();
    } catch (err) {
        console.error(err);
    }

    const standingsData = await getLeagueStandings(fetch, gamesMissed);
    const leagueTeamManagersData = await getLeagueTeamManagers();

    return {
        standingsData,
        leagueTeamManagersData
    };
}

import { getLeagueStandings, getLeagueTeamManagers } from '$lib/utils/helper';

export async function load({ fetch }) {

    const standingsData = getLeagueStandings(fetch);
    const leagueTeamManagersData = getLeagueTeamManagers();

    return {
        standingsData,
        leagueTeamManagersData
    };
}
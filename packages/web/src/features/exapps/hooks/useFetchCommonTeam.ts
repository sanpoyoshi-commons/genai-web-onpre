import type { Team } from 'genai-web';
import useSWR from 'swr';
import { apiPath, teamApiFetcher } from '@/lib/fetcher';
import { COMMON_EXAPPS_TEAM_ID } from '../constants';

export const useFetchCommonTeam = () => {
  const { data, isLoading, error } = useSWR<Team>(
    apiPath`/teams/${COMMON_EXAPPS_TEAM_ID}`,
    teamApiFetcher,
  );

  return {
    commonTeamExists: !error && !!data,
    isLoading,
  };
};

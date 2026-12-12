import { InvokeExAppHistory } from 'genai-web';
import { apiPath, teamApi } from '@/lib/fetcher';

export const useDeleteExAppInvokeHistory = () => {
  const deleteHistory = async (history: InvokeExAppHistory) => {
    await teamApi.delete(
      apiPath`/teams/${history.teamId}/exapps/${history.exAppId}/history?createdDate=${history.createdDate}`,
    );
  };

  return {
    deleteHistory,
  };
};

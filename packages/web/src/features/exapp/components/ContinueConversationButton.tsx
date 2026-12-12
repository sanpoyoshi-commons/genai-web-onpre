import { useState } from 'react';
import { useParams } from 'react-router';
import { LoadingButton } from '@/components/ui/LoadingButton';
import { useExAppInvokedHistories } from '../hooks/useExAppInvokedHistories';
import { useHistoryInputs } from '../hooks/useHistoryInputs';
import { useExAppInvokeStore } from '../stores/useExAppInvokeStore';
import { saveConversationHandoff } from '../utils/conversationHandoff';

export const ContinueConversationButton = () => {
  const { teamId = '', exAppId = '' } = useParams<{ teamId: string; exAppId: string }>();
  const { exAppResponse } = useExAppInvokeStore();
  const { latestHistory } = useExAppInvokedHistories(teamId, exAppId);
  // 大きな入力を退避した行は、一覧に入力が載っていない。押したときに詳細 API から取り直す。
  const { isLoadingInputs, ensureInputs } = useHistoryInputs(latestHistory);
  const [continueFailed, setContinueFailed] = useState(false);

  if (!exAppResponse || latestHistory?.status !== 'COMPLETED') {
    return null;
  }

  return (
    <div className='mt-4 desktop:mt-6'>
      <LoadingButton
        onClick={async () => {
          setContinueFailed(false);
          const resolved = await ensureInputs();
          if (!resolved) {
            setContinueFailed(true);
            return;
          }
          saveConversationHandoff(resolved);
          location.href = `/apps/${resolved.teamId}/${resolved.exAppId}`;
        }}
        loading={isLoadingInputs}
        variant='outline'
        size='lg'
        className='mx-auto flex w-60 items-center justify-center'
      >
        会話を続ける
      </LoadingButton>
      {continueFailed && (
        <p role='alert' className='mt-2 text-center text-error-1'>
          前の入力を読み込めなかったため、会話を続けられませんでした。もう一度お試しください。
        </p>
      )}
    </div>
  );
};

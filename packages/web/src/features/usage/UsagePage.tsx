import { type FormEvent, useState } from 'react';
import { PageTitle } from '@/components/PageTitle';
import { Button } from '@/components/ui/dads/Button';
import { Divider } from '@/components/ui/dads/Divider';
import { ErrorText } from '@/components/ui/dads/ErrorText';
import { Input } from '@/components/ui/dads/Input';
import { Label } from '@/components/ui/dads/Label';
import { ProgressIndicator } from '@/components/ui/dads/ProgressIndicator';
import { SupportText } from '@/components/ui/dads/SupportText';
import { APP_TITLE } from '@/constants';
import { LayoutBody } from '@/layout/LayoutBody';
import { isApiError } from '@/lib/fetcher';
import { ModelStatsTable } from './components/ModelStatsTable';
import { UsageSummary } from './components/UsageSummary';
import { UsageTable } from './components/UsageTable';
import { useUsage } from './hooks/useUsage';
import { defaultPeriod, MAX_PERIOD_DAYS, validatePeriod } from './utils/period';

/**
 * 自分の LLM の使用量（日・モデル・機能ごとの表と、モデルごとの実測）。
 * 期間は画面で確かめてから api を呼ぶ（api も同じ上限で 400 を返す）。
 */
export const UsagePage = () => {
  const [initial] = useState(() => defaultPeriod());
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [period, setPeriod] = useState<{ from: string; to: string }>(initial);
  const [periodError, setPeriodError] = useState<string | undefined>(undefined);

  const { data, error, isLoading } = useUsage(periodError ? undefined : period);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const message = validatePeriod(from, to);
    setPeriodError(message);
    if (!message) {
      setPeriod({ from, to });
    }
  };

  const showCost = (data?.totals.estimatedCostUsd ?? 0) > 0;

  return (
    <LayoutBody>
      <PageTitle title={`使用量 | ${APP_TITLE}`} />
      <div className='mx-6 max-w-[calc(1024/16*1rem)] py-6 lg:mx-10 lg:pb-8'>
        <h1 className='text-std-20B-160 lg:text-std-24B-150'>使用量</h1>
        <p className='mt-4 text-std-16N-170'>
          自分が使った LLM の回数・トークン数・かかった時間を、日・モデル・機能ごとに見られます。
        </p>

        <form className='mt-6 flex flex-wrap items-end gap-4' onSubmit={onSubmit} noValidate>
          <div className='flex flex-col gap-1'>
            <Label htmlFor='usage-from' size='sm'>
              開始日
            </Label>
            <Input
              id='usage-from'
              type='date'
              blockSize='md'
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              isError={!!periodError}
              aria-describedby={periodError ? 'usage-period-error' : undefined}
            />
          </div>
          <div className='flex flex-col gap-1'>
            <Label htmlFor='usage-to' size='sm'>
              終了日
            </Label>
            <Input
              id='usage-to'
              type='date'
              blockSize='md'
              value={to}
              onChange={(e) => setTo(e.target.value)}
              isError={!!periodError}
              aria-describedby={periodError ? 'usage-period-error' : undefined}
            />
          </div>
          <Button type='submit' variant='solid-fill' size='md'>
            表示
          </Button>
        </form>
        <SupportText className='mt-2'>期間は {MAX_PERIOD_DAYS} 日以内で選べます。</SupportText>
        {periodError && (
          <ErrorText id='usage-period-error' className='mt-2' role='alert'>
            {periodError}
          </ErrorText>
        )}

        <Divider className='my-6' />

        {!periodError && isLoading && <ProgressIndicator label='読み込み中...' />}

        {!periodError && !!error && (
          <p className='text-error-2' role='alert'>
            {isApiError(error) && error.status === 400
              ? '期間を読み取れませんでした。開始日と終了日を確かめてください。'
              : '使用量を読み込めませんでした。時間をおいて、もう一度表示してください。'}
          </p>
        )}

        {!periodError && !error && data && (
          <>
            <SupportText>
              {data.from} から {data.to} まで。日付は {data.timeZone} で区切っています。
            </SupportText>

            {data.rows.length === 0 ? (
              <p className='mt-4 text-std-16N-170'>この期間に LLM を使った記録はありません。</p>
            ) : (
              <>
                <UsageSummary totals={data.totals} showCost={showCost} />
                {!showCost && (
                  <SupportText className='mt-2'>
                    ローカルのモデルは費用 0 として数えています。
                  </SupportText>
                )}
                <ModelStatsTable rows={data.rows} />
                <UsageTable rows={data.rows} showCost={showCost} />
              </>
            )}
          </>
        )}
      </div>
    </LayoutBody>
  );
};

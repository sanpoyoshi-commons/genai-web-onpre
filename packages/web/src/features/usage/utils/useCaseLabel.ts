const USE_CASE_LABELS: Record<string, string> = {
  predict_stream: 'チャット',
  predict: 'チャット（ストリームなし）',
  predict_title: '会話のタイトル',
  rag: 'ナレッジ集',
  law_rag: '法令調査',
  code_interpreter: 'データ分析',
  judge: '判定',
};

/** api の useCase を画面の名前にする。知らない値はそのまま返す。 */
export const useCaseLabel = (useCase: string): string =>
  Object.prototype.hasOwnProperty.call(USE_CASE_LABELS, useCase)
    ? USE_CASE_LABELS[useCase]
    : useCase;

import mermaid, { type MermaidConfig } from 'mermaid';

// mermaid の既定の secure（図の中の %%{init: ...}%% から変えられない設定）。
const MERMAID_DEFAULT_SECURE = [
  'secure',
  'securityLevel',
  'startOnLoad',
  'maxTextSize',
  'suppressErrorRendering',
  'maxEdges',
];

/**
 * 画面で描く図の mermaid 設定。mermaid は設定をアプリ全体で 1 つしか持たないため、
 * 図を描くコンポーネントはどれもこの設定を使う（別々の設定にすると、後から読み込まれた方が
 * 先の方の設定を上書きする）。
 *
 * - htmlLabels: false … ラベルを HTML ではなく SVG の文字で描く。HTML ラベルでは、モデルの
 *   出力や貼り付けた図のラベルに書かれた `<img src="https://...">` や `style="background:url(...)"`
 *   が、表示しただけで外部への取得を起こす（securityLevel を strict にしても止まらない）。
 * - secure に htmlLabels を足す … 図の中の `%%{init: {"htmlLabels": true}}%%` で戻せないようにする。
 *   ルートの htmlLabels は、図の種類ごとの htmlLabels（flowchart.htmlLabels など）より優先される。
 */
export const MERMAID_CONFIG: MermaidConfig = {
  // syntax error が dom node に勝手に追加されないようにする
  // https://github.com/mermaid-js/mermaid/pull/4359
  suppressErrorRendering: true,
  securityLevel: 'antiscript', // SVG描画は許可しつつ script を無効化（LLM/外部API 出力対策）
  fontFamily: 'monospace',
  fontSize: 16,
  htmlLabels: false,
  theme: 'default', // mermaid 12 の既定は redux-color。従来の見た目を保つため明示する
  look: 'classic', // mermaid 12 の既定は neo。従来の見た目を保つため明示する
  secure: [...MERMAID_DEFAULT_SECURE, 'htmlLabels'],
};

export const initializeMermaid = (): void => {
  mermaid.initialize(MERMAID_CONFIG);
};

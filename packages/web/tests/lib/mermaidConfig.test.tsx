import { render, waitFor } from '@testing-library/react';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { MermaidRenderer } from '../../src/features/exapp/components/MermaidRenderer';
import { Mermaid } from '../../src/features/generate-diagram/components/Mermaid';
import { MERMAID_CONFIG } from '../../src/lib/mermaidConfig';

// jsdom は SVG の寸法を測れないため、mermaid が描けるだけの値を返す。
const svgProto = SVGElement.prototype as unknown as {
  getBBox?: () => { x: number; y: number; width: number; height: number };
  getComputedTextLength?: () => number;
};
const originalGetBBox = svgProto.getBBox;
const originalGetComputedTextLength = svgProto.getComputedTextLength;
// HTML ラベルの img は読み込みを待たれる。jsdom は画像を読まないので、読み込み済みとして扱う。
const originalImageComplete = Object.getOwnPropertyDescriptor(
  HTMLImageElement.prototype,
  'complete',
);

const EXTERNAL = 'external.example';
const IMG_LABEL = `graph TD\nA["<img src='https://${EXTERNAL}/px.png'>"]-->B`;
const STYLE_LABEL = `graph TD\nA["<span style='background:url(https://${EXTERNAL}/bg.png)'>x</span>"]-->B`;
const DIRECTIVE = `%%{init: {"htmlLabels": true, "flowchart": {"htmlLabels": true}}}%%\n${IMG_LABEL}`;
const BENIGN = 'graph TD\nA[開始]-->B{条件}\nB-->|はい|C[処理]';

// 描いている途中に、文書へ一度でも差し込まれた img を記録する（ブラウザなら差し込んだ時点で取得が走る）。
let insertedImages: string[] = [];
const observer = new MutationObserver((mutations) => {
  for (const mutation of mutations) {
    for (const node of mutation.addedNodes) {
      if (!(node instanceof Element)) {
        continue;
      }
      const images = node.tagName === 'IMG' ? [node] : [...node.querySelectorAll('img')];
      for (const image of images) {
        insertedImages.push(image.getAttribute('src') ?? '');
      }
    }
  }
});

const externalReferences = (root: Element): string[] =>
  [root, ...root.querySelectorAll('*')].flatMap((element) =>
    [...element.attributes]
      .filter((attribute) => attribute.value.includes(EXTERNAL))
      .map((attribute) => `${element.tagName}[${attribute.name}]`),
  );

const renderedSvg = async (container: HTMLElement): Promise<SVGSVGElement> => {
  let svg: SVGSVGElement | null = null;
  await waitFor(
    () => {
      svg = container.querySelector('svg');
      expect(svg).not.toBeNull();
    },
    { timeout: 5000 },
  );
  return svg as unknown as SVGSVGElement;
};

describe('mermaid labels', () => {
  beforeAll(() => {
    svgProto.getBBox = () => ({ x: 0, y: 0, width: 50, height: 20 });
    svgProto.getComputedTextLength = () => 50;
    Object.defineProperty(HTMLImageElement.prototype, 'complete', {
      get: () => true,
      configurable: true,
    });
    observer.observe(document, { childList: true, subtree: true });
  });

  afterAll(() => {
    observer.disconnect();
    svgProto.getBBox = originalGetBBox;
    svgProto.getComputedTextLength = originalGetComputedTextLength;
    if (originalImageComplete) {
      Object.defineProperty(HTMLImageElement.prototype, 'complete', originalImageComplete);
    }
  });

  beforeEach(() => {
    insertedImages = [];
  });

  it('turns off HTML labels and does not let a diagram turn them back on', () => {
    expect(MERMAID_CONFIG.htmlLabels).toBe(false);
    expect(MERMAID_CONFIG.secure).toContain('htmlLabels');
  });

  it.each([
    ['an img label', IMG_LABEL],
    ['a style url() label', STYLE_LABEL],
    ['an init directive that turns HTML labels on', DIRECTIVE],
  ])('MermaidRenderer does not load external resources from %s', async (_name, code) => {
    const { container } = render(<MermaidRenderer code={code} />);
    const svg = await renderedSvg(container);

    expect(insertedImages.filter((src) => src.includes(EXTERNAL))).toEqual([]);
    expect(svg.querySelector('foreignObject')).toBeNull();
    expect(externalReferences(svg)).toEqual([]);
  });

  it('the diagram generation view does not load external resources from labels', async () => {
    const { container } = render(<Mermaid code={DIRECTIVE} />);
    const svg = await renderedSvg(container);

    expect(insertedImages.filter((src) => src.includes(EXTERNAL))).toEqual([]);
    expect(svg.querySelector('foreignObject')).toBeNull();
    expect(externalReferences(svg)).toEqual([]);
  });

  it('still draws ordinary labels as SVG text', async () => {
    const { container } = render(<MermaidRenderer code={BENIGN} />);
    const svg = await renderedSvg(container);

    expect(svg.textContent).toContain('開始');
    expect(svg.textContent).toContain('はい');
    expect(svg.querySelector('foreignObject')).toBeNull();
  });
});

import { toPng } from 'html-to-image';
import { downloadFile } from './backup';

/** Renders a DOM node to PNG, then shares it (Web Share API) or downloads it. */
export async function shareNode(node: HTMLElement, filename: string, title: string): Promise<'shared' | 'downloaded'> {
  const dataUrl = await toPng(node, { pixelRatio: 2, cacheBust: true, skipFonts: true });
  const blob = await (await fetch(dataUrl)).blob();
  const file = new File([blob], `${filename}.png`, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'shared';
    }
  }
  downloadFile(`${filename}.png`, blob, 'image/png');
  return 'downloaded';
}

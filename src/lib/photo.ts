/** Turns a picked image into a small square JPEG data URL (~5-10 KB) so it fits comfortably in local storage. */
export async function fileToAvatar(file: File, size = 128): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Please pick an image file.');
  let source: CanvasImageSource & { width: number; height: number };
  let cleanup = () => {};
  try {
    source = await createImageBitmap(file, { imageOrientation: 'from-image' });
    cleanup = () => (source as ImageBitmap).close();
  } catch {
    const url = URL.createObjectURL(file);
    const img = new Image();
    await new Promise<void>((res, rej) => {
      img.onload = () => res();
      img.onerror = () => rej(new Error('Could not read that image.'));
      img.src = url;
    });
    URL.revokeObjectURL(url);
    source = img;
  }
  const side = Math.min(source.width, source.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not process the image.');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(source, (source.width - side) / 2, (source.height - side) / 2, side, side, 0, 0, size, size);
  cleanup();
  return canvas.toDataURL('image/jpeg', 0.8);
}

/** A team logo: kept whole (no square crop) on a transparent PNG, at most `size` px on the long side. */
export async function fileToLogo(file: File, size = 160): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Please pick an image file.');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((res, rej) => {
      img.onload = () => res();
      img.onerror = () => rej(new Error('Could not read that image.'));
      img.src = url;
    });
    const k = Math.min(1, size / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * k));
    const h = Math.max(1, Math.round(img.height * k));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not process the image.');
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

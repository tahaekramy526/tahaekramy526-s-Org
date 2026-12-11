/**
 * Reads an image file selected from the user's device, crops it to a centered square,
 * resizes it to 192x192, and compresses it to a compact JPEG data URL suitable for
 * Firestore persistence (strictly under 55,000 characters).
 */
export async function processAvatarFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('INVALID_IMAGE_TYPE');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('IMAGE_TOO_LARGE');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('READ_FAILED'));
    };
    reader.onerror = () => reject(new Error('READ_FAILED'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('DECODE_FAILED'));
    el.src = dataUrl;
  });

  const targetSize = 192;
  const canvas = document.createElement('canvas');
  canvas.width = targetSize;
  canvas.height = targetSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('CANVAS_UNAVAILABLE');

  // Center-crop to square before scaling
  const minSide = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
  const sx = Math.max(0, Math.floor(((img.naturalWidth || img.width) - minSide) / 2));
  const sy = Math.max(0, Math.floor(((img.naturalHeight || img.height) - minSide) / 2));

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetSize, targetSize);
  ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, targetSize, targetSize);

  const qualities = [0.82, 0.7, 0.56, 0.42];
  for (const q of qualities) {
    const out = canvas.toDataURL('image/jpeg', q);
    if (out.length <= 55000) {
      return out;
    }
  }

  // Fallback smaller canvas if still dense
  const smallCanvas = document.createElement('canvas');
  smallCanvas.width = 128;
  smallCanvas.height = 128;
  const sCtx = smallCanvas.getContext('2d');
  if (!sCtx) throw new Error('CANVAS_UNAVAILABLE');
  sCtx.fillStyle = '#ffffff';
  sCtx.fillRect(0, 0, 128, 128);
  sCtx.drawImage(canvas, 0, 0, 128, 128);
  return smallCanvas.toDataURL('image/jpeg', 0.65);
}

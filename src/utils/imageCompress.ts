export interface CompressedImageResult {
  dataUrl: string;
  sizeKb: number;
}

const MAX_DIMENSION = 800;
const TARGET_MAX_BYTES = 190 * 1024;

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('خواندن فایل تصویر ناموفق بود.'));
    };
    img.src = objectUrl;
  });
}

function estimateBase64Bytes(dataUrl: string): number {
  const base64 = dataUrl.split(',')[1] || '';
  return Math.ceil((base64.length * 3) / 4);
}

export async function compressImageToBase64(
  file: File
): Promise<CompressedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('لطفاً فقط فایل تصویر (JPG، PNG یا WebP) انتخاب کنید.');
  }

  if (file.size > 12 * 1024 * 1024) {
    throw new Error('حجم فایل تصویر نباید بیشتر از ۱۲ مگابایت باشد.');
  }

  const image = await loadImageFromFile(file);

  let width = image.naturalWidth || image.width;
  let height = image.naturalHeight || image.height;

  if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
    if (width >= height) {
      height = Math.round((height * MAX_DIMENSION) / width);
      width = MAX_DIMENSION;
    } else {
      width = Math.round((width * MAX_DIMENSION) / height);
      height = MAX_DIMENSION;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('مرورگر امکان فشرده‌سازی تصویر را ندارد.');
  }

  // Paint clean cool-gray studio background so transparent PNGs convert cleanly to JPEG
  ctx.fillStyle = '#E7EDF3';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);

  let quality = 0.78;
  let dataUrl = canvas.toDataURL('image/jpeg', quality);

  while (estimateBase64Bytes(dataUrl) > TARGET_MAX_BYTES && quality > 0.35) {
    quality = Math.max(0.35, quality - 0.12);
    dataUrl = canvas.toDataURL('image/jpeg', quality);
  }

  // If still large, scale down one more step
  if (estimateBase64Bytes(dataUrl) > TARGET_MAX_BYTES) {
    const smallerCanvas = document.createElement('canvas');
    smallerCanvas.width = Math.max(1, Math.round(canvas.width * 0.7));
    smallerCanvas.height = Math.max(1, Math.round(canvas.height * 0.7));
    const smallCtx = smallerCanvas.getContext('2d');
    if (smallCtx) {
      smallCtx.fillStyle = '#E7EDF3';
      smallCtx.fillRect(0, 0, smallerCanvas.width, smallerCanvas.height);
      smallCtx.drawImage(
        canvas,
        0,
        0,
        smallerCanvas.width,
        smallerCanvas.height
      );
      dataUrl = smallerCanvas.toDataURL('image/jpeg', 0.65);
    }
  }

  return {
    dataUrl,
    sizeKb: Math.max(1, Math.round(estimateBase64Bytes(dataUrl) / 1024)),
  };
}

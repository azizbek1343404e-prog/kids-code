'use client';

const LONGEST_SIDE = 1600;
/** Pictures up to this size are sent as they are. */
const SMALL = 700 * 1024;
export const PICTURE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

/**
 * Phone photos have 3-10 MB. A page does not need that much, and neither does somebody's mobile
 * data. Returns null when the file is not a picture this browser can open.
 */
export async function shrinkPicture(file: File): Promise<Blob | null> {
  if (file.size <= SMALL && PICTURE_TYPES.includes(file.type)) return file;
  // Animations would lose their movement.
  if (file.type === 'image/gif') return file;
  const image = new Image();
  const address = URL.createObjectURL(file);
  try {
    image.src = address;
    await image.decode();
    const scale = Math.min(1, LONGEST_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) return null;
    // JPEG has no transparency, and white is better than black behind a logo.
    context.fillStyle = 'white';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82));
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(address);
  }
}

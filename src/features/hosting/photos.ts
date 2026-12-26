/**
 * Phones write the place, the time and the device into every photo. A child's site must not show where
 * the child lives, so this information is removed. The picture itself does not change.
 */

const JPEG_START = 0xd8;
const JPEG_END = 0xd9;
const JPEG_SCAN = 0xda;
const COMMENT = 0xfe;

const text = (data: Buffer, from: number, length: number): string => data.toString('latin1', from, from + length);

/** 1-8, or 0 when the photo does not say how to turn it. */
function orientationOf(exif: Buffer): number {
  if (text(exif, 0, 6) !== 'Exif\0\0') return 0;
  const tiff = exif.subarray(6);
  const little = text(tiff, 0, 2) === 'II';
  const u16 = (offset: number): number => (little ? tiff.readUInt16LE(offset) : tiff.readUInt16BE(offset));
  const u32 = (offset: number): number => (little ? tiff.readUInt32LE(offset) : tiff.readUInt32BE(offset));
  const start = u32(4);
  for (let index = 0; index < u16(start); index += 1) {
    const entry = start + 2 + index * 12;
    if (u16(entry) === 0x0112) return u16(entry + 8);
  }
  return 0;
}

/** The smallest valid EXIF block: only "turn the picture like this". */
const onlyOrientation = (value: number): Buffer =>
  Buffer.concat([Buffer.from([0xff, 0xe1, 0x00, 0x22]), Buffer.from('Exif\0\0MM\0*', 'latin1'), Buffer.from([0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, value, 0, 0, 0, 0, 0, 0])]);

function cleanJpeg(data: Buffer): Buffer {
  const parts: Buffer[] = [data.subarray(0, 2)];
  let turn = 0;
  let position = 2;
  while (position < data.length) {
    if (data[position] !== 0xff) throw new Error('not a marker');
    const marker = data[position + 1] ?? 0;
    if (marker === 0xff) {
      position += 1;
      continue;
    }
    if (marker === JPEG_END) {
      // Some phones hide a second photo or a video behind the end.
      parts.push(data.subarray(position, position + 2));
      break;
    }
    if (marker === JPEG_START || (marker >= 0xd0 && marker <= 0xd7)) throw new Error('unexpected marker');
    let end = position + 2 + data.readUInt16BE(position + 2);
    const body = data.subarray(position + 4, end);
    if (marker === JPEG_SCAN) {
      while (end < data.length && !(data[end] === 0xff && data[end + 1] !== 0 && !((data[end + 1] ?? 0) >= 0xd0 && (data[end + 1] ?? 0) <= 0xd7))) end += 1;
    }
    const application = marker >= 0xe0 && marker <= 0xef;
    // Kept: the frame itself, colour profile and colour transform. Everything else says something about the owner.
    const useful = marker === 0xe0 || (marker === 0xe2 && text(body, 0, 11) === 'ICC_PROFILE') || (marker === 0xee && text(body, 0, 5) === 'Adobe');
    if (marker === 0xe1 && !turn) turn = orientationOf(body);
    if ((!application && marker !== COMMENT) || useful) parts.push(data.subarray(position, end));
    position = end;
  }
  if (turn > 1 && turn <= 8) parts.splice(1, 0, onlyOrientation(turn));
  return Buffer.concat(parts);
}

const PNG_KEEP = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'cHRM', 'sRGB', 'iCCP', 'cICP', 'sBIT', 'bKGD', 'pHYs', 'acTL', 'fcTL', 'fdAT']);

function cleanPng(data: Buffer): Buffer {
  const parts: Buffer[] = [data.subarray(0, 8)];
  for (let position = 8; position < data.length; ) {
    const end = position + 12 + data.readUInt32BE(position);
    const name = text(data, position + 4, 4);
    if (PNG_KEEP.has(name)) parts.push(data.subarray(position, end));
    if (name === 'IEND') break;
    position = end;
  }
  return Buffer.concat(parts);
}

function cleanWebp(data: Buffer): Buffer {
  const parts: Buffer[] = [];
  for (let position = 12; position + 8 <= data.length; ) {
    const name = text(data, position, 4);
    const size = data.readUInt32LE(position + 4);
    const end = position + 8 + size + (size % 2);
    if (name !== 'EXIF' && name !== 'XMP ') {
      const part = Buffer.from(data.subarray(position, end));
      // The header chunk also says whether the two removed parts exist.
      if (name === 'VP8X' && part.length > 8) part[8] = (part[8] ?? 0) & ~0x0c;
      parts.push(part);
    }
    position = end;
  }
  const body = Buffer.concat(parts);
  const size = Buffer.alloc(4);
  size.writeUInt32LE(body.length + 4);
  return Buffer.concat([Buffer.from('RIFF'), size, Buffer.from('WEBP'), body]);
}

const CLEANERS: Record<string, (data: Buffer) => Buffer> = { 'image/jpeg': cleanJpeg, 'image/png': cleanPng, 'image/webp': cleanWebp };

export function withoutPrivateData(data: Buffer, contentType: string): Buffer {
  try {
    return CLEANERS[contentType]?.(data) ?? data;
  } catch {
    // A damaged picture stays as it is. The browser decides whether it can show it.
    return data;
  }
}

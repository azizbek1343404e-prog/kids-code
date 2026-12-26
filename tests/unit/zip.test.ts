import { describe, expect, it } from 'vitest';
import { cleanPath, contentTypeOf } from '@/features/hosting/files';
import { withoutPrivateData } from '@/features/hosting/photos';
import { readZip, type ZipLimits } from '@/features/hosting/zip';
import type { AppError } from '@/lib/errors';
import { JPEG, phonePhoto, PLACE, PNG, pngWithPlace, WEBP, webpWithPlace } from '../helpers/pictures';
import { makeZip, type ZipEntry } from '../helpers/zip';

const LIMITS: ZipLimits = { zipMb: 1, unpackedMb: 3, fileMb: 2, files: 10 };
const index: ZipEntry = { name: 'index.html', data: '<h1>Salom</h1>' };

const paths = async (entries: ZipEntry[]): Promise<string[]> => (await readZip(makeZip(entries), LIMITS)).files.map(({ path }) => path);
const problem = async (archive: Buffer | ZipEntry[], limits = LIMITS): Promise<string> =>
  readZip(Buffer.isBuffer(archive) ? archive : makeZip(archive), limits).then(() => 'accepted', (error: AppError) => (error.values.path ? `${error.code} ${error.values.path}` : error.code));

describe('dangerous archives', () => {
  it('never lets a name leave the site (zip-slip)', async () => {
    for (const name of ['../evil.html', '../../etc/passwd', 'a/../../evil.html', '/etc/passwd', 'C:/windows/evil.html', 'a/..', 'a//b.html', 'a/./b.html', '..\\..\\evil.html', 'nul\0.html', 'line\nbreak.html']) {
      expect(await problem([index, { name, data: 'x' }]), name).toMatch(/^ZIP_PATH/);
    }
    expect(await problem([index, { name: `${'a/'.repeat(120)}x.html` }])).toMatch(/^ZIP_PATH/);
    expect(await problem([index, { name: '../folder/' }])).toMatch(/^ZIP_PATH/);
    // Dangerous names are refused even when the file itself would be skipped.
    expect(await problem([index, { name: '../.git/config', data: 'x' }])).toMatch(/^ZIP_PATH/);
  });

  it('refuses links and other special files', async () => {
    expect(await problem([index, { name: 'secret.txt', data: '/etc/passwd', mode: 0o120777 }])).toBe('ZIP_LINK secret.txt');
    expect(await problem([index, { name: 'pipe.txt', mode: 0o010644 }])).toBe('ZIP_LINK pipe.txt');
    expect(await problem([index, { name: 'disk.txt', mode: 0o060644 }])).toBe('ZIP_LINK disk.txt');
    // Archives made by simple tools have no mode at all.
    expect(await problem([{ ...index, mode: 0 }])).toBe('accepted');
  });

  it('stops zip bombs before and while unpacking', async () => {
    const megabyte = Buffer.alloc(1024 * 1024, ' ');
    const four = ['a', 'b', 'c', 'd'].map((name) => ({ name: `${name}.txt`, data: megabyte }));
    expect(makeZip(four).length).toBeLessThan(10_000);
    expect(await problem([index, ...four])).toBe('ZIP_BOMB');
    expect(await problem([index, { name: 'big.txt', data: Buffer.alloc(2 * 1024 * 1024 + 1, ' ') }])).toBe('FILE_TOO_BIG big.txt');
    // The archive says 10 bytes, but a megabyte comes out.
    expect(await problem([index, { name: 'liar.txt', data: megabyte, declaredSize: 10 }])).toBe('ZIP_INVALID');
    expect(await problem([index, { name: 'liar.txt', data: 'short', declaredSize: 1000 }])).toBe('ZIP_INVALID');
    expect(await problem([index, ...Array.from({ length: 10 }, (_, number) => ({ name: `${number}.txt` }))])).toBe('ZIP_TOO_MANY');
    expect(await problem([index], { ...LIMITS, zipMb: 0.0001 })).toBe('ZIP_TOO_BIG');
  });

  it('refuses damaged, encrypted and ambiguous archives', async () => {
    expect(await problem(Buffer.from('not a zip'))).toBe('ZIP_INVALID');
    expect(await problem(Buffer.alloc(0))).toBe('ZIP_INVALID');
    expect(await problem(makeZip([index]).subarray(0, 60))).toBe('ZIP_INVALID');
    expect(await problem([{ ...index, wrongChecksum: true }])).toBe('ZIP_INVALID');
    expect(await problem([index, { ...index, data: 'other' }])).toBe('ZIP_INVALID');
    expect(await problem([{ ...index, encrypted: true }])).toBe('ZIP_ENCRYPTED');
  });
});

describe('ordinary archives', () => {
  it('ignores what computers add and reports files a site cannot use', async () => {
    const { files, skipped } = await readZip(
      makeZip([index, { name: 'css/' }, { name: 'css/style.css', data: 'a{}', store: true }, { name: '__MACOSX/._index.html' }, { name: '.DS_Store' }, { name: '.git/config' }, { name: 'node_modules/a/b.js' }, { name: 'server.py', data: 'x' }, { name: 'LICENSE' }]),
      LIMITS,
    );
    expect(files.map(({ path }) => path)).toEqual(['index.html', 'css/style.css']);
    expect(files[1]).toMatchObject({ contentType: 'text/css; charset=utf-8', data: Buffer.from('a{}') });
    expect(skipped).toEqual(['server.py', 'LICENSE']);
  });

  it('takes the content out of an outer folder', async () => {
    expect(await paths([{ name: 'sayt/index.html' }, { name: 'sayt/rasm/a.txt' }, { name: '__MACOSX/x' }])).toEqual(['index.html', 'rasm/a.txt']);
    expect(await paths([{ name: 'a/b/index.html' }, { name: 'a/b/c.css' }])).toEqual(['index.html', 'c.css']);
    expect(await paths([index, { name: 'pages/about.html' }])).toEqual(['index.html', 'pages/about.html']);
    expect(await paths([{ name: 'tools\\.keep' }, { name: 'sayt\\index.html' }])).toEqual(['index.html']);
  });

  it('needs a start page and forgives its capital letter', async () => {
    expect(await paths([{ name: 'Index.HTML' }])).toEqual(['Index.HTML', 'index.html']);
    expect(await paths([{ name: 'index.htm' }])).toEqual(['index.htm', 'index.html']);
    expect(await problem([{ name: 'about.html' }])).toBe('NO_INDEX');
    expect(await problem([{ name: 'a/index.html' }, { name: 'b/index.html' }])).toBe('NO_INDEX');
    expect(await problem([])).toBe('NO_INDEX');
  });

  it('checks that the content fits the name', async () => {
    expect(contentTypeOf('a.png', PNG)).toBe('image/png');
    // Wrong names are common for downloaded pictures. The browser gets the true type.
    expect(contentTypeOf('a.png', JPEG)).toBe('image/jpeg');
    expect(contentTypeOf('A.WebP', WEBP)).toBe('image/webp');
    expect(contentTypeOf('a.html', Buffer.from('<p>Oʻzbek</p>'))).toBe('text/html; charset=utf-8');
    expect(contentTypeOf('a.html', Buffer.from([0xcf, 0xf0, 0xe8]))).toBe('text/html');
    expect(await problem([index, { name: 'photo.jpg', data: '<script>alert(1)</script>' }])).toBe('FILE_CONTENT photo.jpg');
    expect(await problem([index, { name: 'font.woff2', data: PNG }])).toBe('FILE_CONTENT font.woff2');
    expect(await problem([index, { name: 'app.js', data: Buffer.from('MZ\0\0program') }])).toBe('FILE_CONTENT app.js');
    expect(await problem([index, { name: 'empty.gif' }])).toBe('FILE_CONTENT empty.gif');
  });

  it('keeps names in other alphabets', async () => {
    expect(cleanPath('./rasm/мушук.txt')).toBe('rasm/мушук.txt');
    // macOS writes letters and accents separately, web pages do not.
    expect(cleanPath('cafe\u0301.txt')).toBe('caf\u00e9.txt');
    expect(await paths([index, { name: 'сайт/рақам.txt' }])).toContain('сайт/рақам.txt');
  });
});

describe('photos', () => {
  it('lose the place where they were taken, but keep the picture', () => {
    expect(phonePhoto().includes(PLACE)).toBe(true);
    const photo = withoutPrivateData(phonePhoto(), 'image/jpeg');
    expect(photo.includes(PLACE)).toBe(false);
    // Only the note "turn by 90 degrees" is left, otherwise the photo would lie on its side.
    expect(photo.subarray(2, 38).toString('latin1')).toContain('Exif');
    expect(photo[2 + 4 + 6 + 8 + 2 + 9]).toBe(6);
    expect(Buffer.concat([photo.subarray(0, 2), photo.subarray(38)])).toEqual(JPEG);
    expect(withoutPrivateData(pngWithPlace(), 'image/png')).toEqual(PNG);
    expect(withoutPrivateData(webpWithPlace(), 'image/webp')).toEqual(WEBP);
  });

  it('stay as they are when there is nothing to remove or they are damaged', () => {
    for (const [data, type] of [[JPEG, 'image/jpeg'], [PNG, 'image/png'], [WEBP, 'image/webp']] as const) expect(withoutPrivateData(data, type)).toEqual(data);
    const damaged = Buffer.concat([JPEG.subarray(0, 20), Buffer.from('????')]);
    expect(withoutPrivateData(damaged, 'image/jpeg')).toEqual(damaged);
  });
});

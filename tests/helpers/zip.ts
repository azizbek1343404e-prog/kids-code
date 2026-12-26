import { crc32, deflateRawSync } from 'node:zlib';

export type ZipEntry = {
  name: string;
  data?: string | Buffer;
  /** Unix mode with the file type, for example 0o120777 for a symbolic link. */
  mode?: number;
  store?: boolean;
  /** Lies about the size, the way a zip bomb does. */
  declaredSize?: number;
  encrypted?: boolean;
  wrongChecksum?: boolean;
};

/** Builds archives by hand, because normal tools refuse to make the dangerous ones. */
export function makeZip(entries: ZipEntry[]): Buffer {
  const body: Buffer[] = [];
  const list: Buffer[] = [];
  let offset = 0;
  for (const { name, data = '', mode = 0o100644, store, declaredSize, encrypted, wrongChecksum } of entries) {
    const raw = Buffer.isBuffer(data) ? data : Buffer.from(data);
    const packed = store ? raw : deflateRawSync(raw);
    const fileName = Buffer.from(name);
    const common = Buffer.alloc(26);
    common.writeUInt16LE(20, 0);
    common.writeUInt16LE(0x800 | (encrypted ? 1 : 0), 2);
    common.writeUInt16LE(store ? 0 : 8, 4);
    common.writeUInt32LE((crc32(raw) ^ (wrongChecksum ? 1 : 0)) >>> 0, 10);
    common.writeUInt32LE(packed.length, 14);
    common.writeUInt32LE(declaredSize ?? raw.length, 18);
    common.writeUInt16LE(fileName.length, 22);
    const local = Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), common, fileName, packed]);
    const central = Buffer.alloc(16);
    central.writeUInt32LE((mode << 16) >>> 0, 6);
    central.writeUInt32LE(offset, 10);
    list.push(Buffer.concat([Buffer.from('PK\x01\x02\x14\x03', 'latin1'), common, central.subarray(0, 14), fileName]));
    body.push(local);
    offset += local.length;
  }
  const directory = Buffer.concat(list);
  const end = Buffer.alloc(22);
  end.write('PK\x05\x06', 'latin1');
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...body, directory, end]);
}

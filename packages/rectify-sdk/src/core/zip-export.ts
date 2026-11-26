/**
 * Pure TypeScript, zero-dependency ZIP 2.0 archive writer (STORE method).
 * Implements IEEE 802.3 CRC-32, UTF-8 filename flag (bit 11 / 0x0800),
 * Local File Headers, Central Directory Headers, and End of Central Directory record.
 */

export interface ZipFileEntry {
  name: string;
  data: Uint8Array;
}

const LOCAL_FILE_HEADER_SIGNATURE = 0x04034b50;
const CENTRAL_DIR_HEADER_SIGNATURE = 0x02014b50;
const END_OF_CENTRAL_DIR_SIGNATURE = 0x06054b50;
const ZIP_VERSION_20 = 20;
const UTF8_GENERAL_PURPOSE_FLAG = 0x0800;
const COMPRESSION_METHOD_STORE = 0;

const textEncoder = new TextEncoder();

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let crc = i;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc & 1) !== 0 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    }
    table[i] = crc >>> 0;
  }
  return table;
})();

function computeCrc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.byteLength; i++) {
    crc = (crc >>> 8) ^ CRC32_TABLE[(crc ^ bytes[i]) & 0xff];
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function getDosDateTime(date: Date): { dosTime: number; dosDate: number } {
  const year = Math.min(2107, Math.max(1980, date.getFullYear()));
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const seconds = Math.floor(date.getSeconds() / 2);

  const dosTime = ((hours & 0x1f) << 11) | ((minutes & 0x3f) << 5) | (seconds & 0x1f);
  const dosDate = (((year - 1980) & 0x7f) << 9) | ((month & 0x0f) << 5) | (day & 0x1f);
  return { dosTime, dosDate };
}

function sanitizeZipPath(rawName: string): string {
  const normalized = rawName.replace(/\\/g, "/").trim();
  const safeSegments = normalized
    .split("/")
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0 && segment !== "." && segment !== "..")
    .map((segment) => segment.replace(/:/g, "_"));

  return safeSegments.length > 0 ? safeSegments.join("/") : "file";
}

function deduplicateFilename(rawName: string, usedLowerNames: Set<string>): string {
  const sanitized = sanitizeZipPath(rawName);
  const lower = sanitized.toLowerCase();
  if (!usedLowerNames.has(lower)) {
    usedLowerNames.add(lower);
    return sanitized;
  }

  const lastSlash = sanitized.lastIndexOf("/");
  const dirPrefix = lastSlash >= 0 ? sanitized.slice(0, lastSlash + 1) : "";
  const baseName = lastSlash >= 0 ? sanitized.slice(lastSlash + 1) : sanitized;
  const dotIdx = baseName.lastIndexOf(".");
  const hasExt = dotIdx > 0;
  const stem = hasExt ? baseName.slice(0, dotIdx) : baseName;
  const ext = hasExt ? baseName.slice(dotIdx) : "";

  let suffix = 2;
  while (true) {
    const candidate = `${dirPrefix}${stem}-${suffix}${ext}`;
    const candidateLower = candidate.toLowerCase();
    if (!usedLowerNames.has(candidateLower)) {
      usedLowerNames.add(candidateLower);
      return candidate;
    }
    suffix += 1;
  }
}

interface PreparedZipEntry {
  nameBytes: Uint8Array;
  data: Uint8Array;
  crc32: number;
  localHeaderOffset: number;
}

export function buildZipBlob(entries: ZipFileEntry[]): Blob {
  if (entries.length > 0xffff) {
    throw new Error("ZIP 2.0 archive cannot exceed 65,535 entries.");
  }

  const { dosTime, dosDate } = getDosDateTime(new Date());
  const usedLowerNames = new Set<string>();
  const prepared: PreparedZipEntry[] = [];

  let localSectionSize = 0;
  let centralDirSize = 0;

  for (const entry of entries) {
    const uniqueName = deduplicateFilename(entry.name, usedLowerNames);
    const nameBytes = textEncoder.encode(uniqueName);
    if (nameBytes.byteLength > 0xffff) {
      throw new Error(`ZIP filename exceeds maximum length: ${uniqueName}`);
    }

    const crc32 = computeCrc32(entry.data);
    prepared.push({
      nameBytes,
      data: entry.data,
      crc32,
      localHeaderOffset: localSectionSize,
    });

    localSectionSize += 30 + nameBytes.byteLength + entry.data.byteLength;
    centralDirSize += 46 + nameBytes.byteLength;
  }

  const totalSize = localSectionSize + centralDirSize + 22;
  const buffer = new ArrayBuffer(totalSize);
  const zipBytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  let offset = 0;

  // Write Local File Headers + file data payloads
  for (const entry of prepared) {
    const dataLength = entry.data.byteLength;
    const nameLength = entry.nameBytes.byteLength;

    view.setUint32(offset, LOCAL_FILE_HEADER_SIGNATURE, true);
    view.setUint16(offset + 4, ZIP_VERSION_20, true);
    view.setUint16(offset + 6, UTF8_GENERAL_PURPOSE_FLAG, true);
    view.setUint16(offset + 8, COMPRESSION_METHOD_STORE, true);
    view.setUint16(offset + 10, dosTime, true);
    view.setUint16(offset + 12, dosDate, true);
    view.setUint32(offset + 14, entry.crc32, true);
    view.setUint32(offset + 18, dataLength, true);
    view.setUint32(offset + 22, dataLength, true);
    view.setUint16(offset + 26, nameLength, true);
    view.setUint16(offset + 28, 0, true); // extra field length
    offset += 30;

    zipBytes.set(entry.nameBytes, offset);
    offset += nameLength;

    zipBytes.set(entry.data, offset);
    offset += dataLength;
  }

  // Write Central Directory Headers
  const centralDirOffset = offset;
  for (const entry of prepared) {
    const dataLength = entry.data.byteLength;
    const nameLength = entry.nameBytes.byteLength;

    view.setUint32(offset, CENTRAL_DIR_HEADER_SIGNATURE, true);
    view.setUint16(offset + 4, ZIP_VERSION_20, true); // version made by
    view.setUint16(offset + 6, ZIP_VERSION_20, true); // version needed
    view.setUint16(offset + 8, UTF8_GENERAL_PURPOSE_FLAG, true);
    view.setUint16(offset + 10, COMPRESSION_METHOD_STORE, true);
    view.setUint16(offset + 12, dosTime, true);
    view.setUint16(offset + 14, dosDate, true);
    view.setUint32(offset + 16, entry.crc32, true);
    view.setUint32(offset + 20, dataLength, true);
    view.setUint32(offset + 24, dataLength, true);
    view.setUint16(offset + 28, nameLength, true);
    view.setUint16(offset + 30, 0, true); // extra field length
    view.setUint16(offset + 32, 0, true); // file comment length
    view.setUint16(offset + 34, 0, true); // disk number start
    view.setUint16(offset + 36, 0, true); // internal file attributes
    view.setUint32(offset + 38, 0, true); // external file attributes
    view.setUint32(offset + 42, entry.localHeaderOffset, true);
    offset += 46;

    zipBytes.set(entry.nameBytes, offset);
    offset += nameLength;
  }

  // Write End of Central Directory (EOCD) record
  view.setUint32(offset, END_OF_CENTRAL_DIR_SIGNATURE, true);
  view.setUint16(offset + 4, 0, true); // number of this disk
  view.setUint16(offset + 6, 0, true); // disk where central directory starts
  view.setUint16(offset + 8, prepared.length, true); // entries on this disk
  view.setUint16(offset + 10, prepared.length, true); // total entries
  view.setUint32(offset + 12, centralDirSize, true);
  view.setUint32(offset + 16, centralDirOffset, true);
  view.setUint16(offset + 20, 0, true); // ZIP file comment length

  return new Blob([zipBytes], { type: "application/zip" });
}

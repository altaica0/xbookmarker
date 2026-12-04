import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateRawSync } from "node:zlib";

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(readFileSync(resolve(rootDir, "package.json"), "utf8"));
const releasesDir = resolve(rootDir, "releases");

// Precomputed IEEE 802.3 CRC-32 table
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function toDosTimeDate(date) {
  const year = Math.max(1980, date.getFullYear());
  const dosTime =
    ((date.getHours() & 0x1f) << 11) |
    ((date.getMinutes() & 0x3f) << 5) |
    ((date.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((year - 1980) & 0x7f) << 9) |
    (((date.getMonth() + 1) & 0x0f) << 5) |
    (date.getDate() & 0x1f);
  return { dosTime, dosDate };
}

/**
 * Pure-Node cross-platform ZIP writer that always emits POSIX `/` entry paths
 * (required by Firefox AMO and Chrome Web Store when packaging on Windows).
 */
function writeZip(outPath, entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const { name, data, mtime } of entries) {
    const posixName = name.replace(/\\/g, "/");
    const nameBuf = Buffer.from(posixName, "utf8");
    const compressed = deflateRawSync(data, { level: 9 });
    const checksum = crc32(data);
    const { dosTime, dosDate } = toDosTimeDate(mtime ?? new Date());

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(8, 8); // deflate
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(data.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8
    centralHeader.writeUInt16LE(8, 10); // deflate
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(data.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  writeFileSync(outPath, Buffer.concat([...localParts, centralBuf, eocd]));
}

function collectFiles(dirPath, baseDir = dirPath) {
  const results = [];
  for (const name of readdirSync(dirPath).sort()) {
    const full = join(dirPath, name);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      results.push(...collectFiles(full, baseDir));
    } else if (stat.isFile()) {
      results.push({
        name: relative(baseDir, full),
        data: readFileSync(full),
        mtime: stat.mtime,
      });
    }
  }
  return results;
}

mkdirSync(releasesDir, { recursive: true });

for (const target of ["firefox", "chrome"]) {
  const targetDir = resolve(rootDir, "dist", target);
  if (!existsSync(resolve(targetDir, "manifest.json"))) {
    throw new Error(`Missing ${targetDir}/manifest.json. Run pnpm build first.`);
  }
  const outZip = resolve(
    releasesDir,
    `xbookmarker-${pkg.version}-${target}.zip`
  );
  const files = collectFiles(targetDir);
  writeZip(outZip, files);
  console.log(
    `Created ${relative(rootDir, outZip)} (${files.length} files)`
  );
}

// Clean source archive for Mozilla AMO reviewer verification
const SOURCE_PATHS = [
  ".gitignore",
  "LICENSE",
  "PRIVACY.md",
  "README.md",
  "app.html",
  "package.json",
  "pnpm-lock.yaml",
  "tsconfig.json",
  "vite.config.ts",
  "vitest.config.ts",
  "public",
  "scripts",
  "src",
];

const sourceEntries = [];
for (const rel of SOURCE_PATHS) {
  const full = resolve(rootDir, rel);
  if (!existsSync(full)) continue;
  const stat = statSync(full);
  if (stat.isDirectory()) {
    sourceEntries.push(...collectFiles(full, rootDir));
  } else if (stat.isFile()) {
    sourceEntries.push({
      name: rel,
      data: readFileSync(full),
      mtime: stat.mtime,
    });
  }
}

const sourceZip = resolve(
  releasesDir,
  `xbookmarker-${pkg.version}-source.zip`
);
writeZip(sourceZip, sourceEntries);
console.log(
  `Created ${relative(rootDir, sourceZip)} (${sourceEntries.length} files)`
);

// A gzipped tar of a folder whose tar bytes depend only on the files' paths and contents: entries in path order, every
// entry 0644 and owned by 0:0, a fixed modification time, and a gzip header with no time or name. Two builds with the
// same files on the same Node make the same archive on any machine. Another Node's zlib can compress the same tar
// differently: the workflow's attach job compares exact bytes and leaves any difference to a maintainer.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const BLOCK = 512;

function header (name, size, mtime) {
  if (Buffer.byteLength(name) > 100) throw new Error(`tar: path longer than 100 bytes: ${name}`);
  const h = Buffer.alloc(BLOCK);
  const field = (value, offset, length) => h.write(value, offset, length, 'utf8');
  const octal = (n, length) => n.toString(8).padStart(length - 1, '0');
  field(name, 0, 100);
  field(octal(0o644, 8), 100, 8);
  field(octal(0, 8), 108, 8); // uid
  field(octal(0, 8), 116, 8); // gid
  field(octal(size, 12), 124, 12);
  field(octal(mtime, 12), 136, 12);
  field('        ', 148, 8); // the checksum is computed with this field as spaces
  field('0', 156, 1); // a regular file
  field('ustar\u000000', 257, 8);
  let sum = 0;
  for (const byte of h) sum += byte;
  field(`${octal(sum, 7)}\u0000`, 148, 8);
  return h;
}

// Archives every file under <root>/<folder> as <folder>/…, with modification time `mtime` (seconds).
export function deterministicTarGz (root, folder, mtime) {
  const files = [];
  const walk = (rel) => {
    for (const entry of fs.readdirSync(path.join(root, rel), { withFileTypes: true })) {
      const child = `${rel}/${entry.name}`;
      if (entry.isDirectory()) walk(child);
      else files.push(child);
    }
  };
  walk(folder);
  const parts = [];
  for (const rel of files.sort()) {
    const bytes = fs.readFileSync(path.join(root, rel));
    parts.push(header(rel, bytes.length, mtime), bytes, Buffer.alloc((BLOCK - (bytes.length % BLOCK)) % BLOCK));
  }
  parts.push(Buffer.alloc(BLOCK * 2));
  const gz = zlib.gzipSync(Buffer.concat(parts), { level: 9 });
  gz[9] = 0xff; // the header's OS byte, which zlib sets per platform: "unknown" everywhere
  return gz;
}

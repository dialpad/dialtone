export function fontFixture() {
  const text = Buffer.from('Version fixture', 'utf16le').swap16();
  const name = Buffer.alloc(18 + text.length);
  name.writeUInt16BE(1, 2);
  name.writeUInt16BE(18, 4);
  name.writeUInt16BE(3, 6);
  name.writeUInt16BE(1, 8);
  name.writeUInt16BE(5, 12);
  name.writeUInt16BE(text.length, 14);
  text.copy(name, 18);
  const tables = {
    head: Buffer.alloc(54),
    name,
    cmap: Buffer.from([0, 1]),
    glyf: Buffer.from([2, 3]),
    hmtx: Buffer.from([4, 5]),
  };
  const entries = Object.entries(tables),
    header = 12 + entries.length * 16;
  const bytes = Buffer.alloc(
    header + entries.reduce((n, [, data]) => n + data.length, 0),
  );
  bytes.writeUInt32BE(0x00010000);
  bytes.writeUInt16BE(entries.length, 4);
  let start = header;
  for (const [index, [tag, data]] of entries.entries()) {
    const offset = 12 + index * 16;
    bytes.write(tag, offset, 'ascii');
    bytes.writeUInt32BE(start, offset + 8);
    bytes.writeUInt32BE(data.length, offset + 12);
    data.copy(bytes, start);
    start += data.length;
  }
  return bytes;
}

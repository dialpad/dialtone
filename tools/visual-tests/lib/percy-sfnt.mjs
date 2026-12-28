// Pure, bounded inspection; nested helpers keep this portable to the container.
export function inspectSfnt(bytes, hash) {
  function ensure(valid) {
    if (!valid) throw new Error('Invalid diagnostic TrueType font');
  }
  function span(start, length, limit) {
    ensure(start <= limit);
    ensure(length <= limit - start);
  }
  function directory(count, end) {
    const tables = {},
      ranges = {};
    for (let i = 0; i < count; i++) {
      const offset = 12 + i * 16,
        tag = bytes.toString('latin1', offset, offset + 4),
        start = bytes.readUInt32BE(offset + 8),
        length = bytes.readUInt32BE(offset + 12);
      ensure(/^[\x20-\x7e]{4}$/.test(tag));
      ensure(!Object.hasOwn(tables, tag));
      ensure(length === 0 || start >= end);
      span(start, length, bytes.length);
      tables[tag] = hash(bytes.subarray(start, start + length));
      ranges[tag] = { start, length };
    }
    return { tables, ranges };
  }
  function versionText(name, offset, storage) {
    const platform = bytes.readUInt16BE(offset),
      length = bytes.readUInt16BE(offset + 8),
      start = storage + bytes.readUInt16BE(offset + 10);
    span(start, length, name.length);
    const value = bytes.subarray(
        name.start + start,
        name.start + start + length,
      ),
      unicode = [0, 3].includes(platform);
    ensure(!unicode || length % 2 === 0);
    return unicode
      ? new TextDecoder('utf-16be', { fatal: true }).decode(value)
      : value.toString('latin1');
  }
  function versions(name) {
    ensure(Boolean(name));
    ensure(name.length >= 6);
    const count = bytes.readUInt16BE(name.start + 2),
      storage = bytes.readUInt16BE(name.start + 4),
      end = 6 + count * 12;
    ensure(end <= name.length);
    ensure(storage >= end);
    ensure(storage <= name.length);
    const values = [];
    for (let i = 0; i < count; i++) {
      const offset = name.start + 6 + i * 12;
      span(
        storage + bytes.readUInt16BE(offset + 10),
        bytes.readUInt16BE(offset + 8),
        name.length,
      );
      if (bytes.readUInt16BE(offset + 6) !== 5) continue;
      const text = versionText(name, offset, storage);
      ensure(text.length > 0);
      if (!values.includes(text)) values.push(text);
    }
    ensure(values.length > 0);
    return values;
  }
  ensure(Buffer.isBuffer(bytes));
  ensure(bytes.length >= 12);
  ensure(bytes.readUInt32BE(0) === 0x00010000);
  const count = bytes.readUInt16BE(4),
    end = 12 + count * 16;
  ensure(count > 0 && count <= 128);
  ensure(end <= bytes.length);
  const { tables, ranges } = directory(count, end);
  return { versionStrings: versions(ranges.name), tables };
}

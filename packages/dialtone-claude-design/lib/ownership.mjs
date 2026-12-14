// Which part of each emitted file the generator owns, for whoever publishes a build over a live system:
//   generated  the generator writes the whole file; the published copy should match the build byte for byte
//   merged     the live file keeps fields the generator doesn't write: design-system.json carries the system's own
//              index (createdOnFiles, convertedFrom and whatever the platform adds), so only the generator's fields
//              are replaced
export const MERGED = new Set(['project/design-system.json']);
export const ownershipOf = (file) => (MERGED.has(file) ? 'merged' : 'generated');

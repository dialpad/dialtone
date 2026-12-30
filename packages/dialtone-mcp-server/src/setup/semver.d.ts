declare module 'semver' {
  const semver: {
    satisfies(version: string, range: string, options?: { includePrerelease?: boolean }): boolean;
    validRange(range: string): string | null;
    valid(version: string): string | null;
    lt(version: string, other: string): boolean;
    gt(version: string, other: string): boolean;
  };
  export default semver;
}

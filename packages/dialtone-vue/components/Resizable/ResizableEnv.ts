// The package has no Node typings; bundlers replace process.env.NODE_ENV.
declare const process: { env: { NODE_ENV?: string } };

/** True in production builds, where dev-only warnings are skipped. */
export function isProduction(): boolean {
  return process.env.NODE_ENV === 'production';
}

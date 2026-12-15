import { isDevelopment } from '../../common/dev';
import type { ResizablePanelConfig } from './ResizableConstants';
import { DEFAULT_PANEL_SIZE } from './ResizableConstants';
import { isValidSizing, parseSizeToPixels } from './ResizableUtils';
import type { ParseSizeOptions, ResizableSizeProp } from './ResizableUtils';

// Internal: the package barrel re-exports ResizableUtils, so these helpers live
// here to stay out of the public API.
// Panel config values come from user props, so a bad one must not silently turn
// into a 0px size (a 0 initial size collapses the panel; a 0 min or max pins it).
// These helpers name the panel and prop in the error and return undefined so the
// caller can fall back to "no limit" or the default size.

const reportedInvalidSizes = new Set<string>();

// JSON.stringify throws on a BigInt or a circular object, and reporting a bad
// value must never stop the fallback from being applied.
function describeValue (value: unknown): string {
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}

function reportInvalidPanelSize (panelId: string, prop: ResizableSizeProp, value: unknown): void {
  // Vue skips this in production builds.
  if (!isDevelopment()) return;

  // Layout runs on every resize; report each panel prop once. Keyed without the
  // value so a generated bad value cannot grow the set.
  const key = `${panelId}\u0000${prop}`;
  if (reportedInvalidSizes.has(key)) return;
  reportedInvalidSizes.add(key);

  console.error(
    `[DtResizable] Invalid ${prop} on panel "${panelId}": ${describeValue(value)}. ` +
    "Expected a size token such as '500' or a percentage such as '25p'. The value is ignored.",
  );
}

/**
 * Parse one size prop of a panel to pixels.
 * Returns undefined when the prop is not set or is invalid, so callers can fall
 * back to the default size or to no limit. '0' is a valid size and returns 0.
 */
export function parsePanelSize (
  config: Pick<ResizablePanelConfig, 'id'> & Partial<Record<ResizableSizeProp, unknown>>,
  prop: ResizableSizeProp,
  containerSize: number,
  options?: ParseSizeOptions,
): number | undefined {
  const value = config[prop];
  if (value === undefined || value === null) return undefined;

  if (typeof value !== 'string' || !isValidSizing(value)) {
    reportInvalidPanelSize(config.id, prop, value);
    return undefined;
  }

  return parseSizeToPixels(value, containerSize, options);
}

/**
 * Initial pixel size of a panel: its initialSize, or the default size when the
 * prop is not set or is invalid.
 */
export function parseInitialPanelSize (
  config: Pick<ResizablePanelConfig, 'id'> & Partial<Record<ResizableSizeProp, unknown>>,
  containerSize: number,
): number {
  return parsePanelSize(config, 'initialSize', containerSize)
    ?? parseSizeToPixels(DEFAULT_PANEL_SIZE, containerSize);
}

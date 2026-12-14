import { useEffect, useRef } from 'react';
import { isDevelopment } from '../dev';

/**
 * Development-only: logs when an element has neither a non-blank aria-label nor aria-labelledby.
 * aria-labelledby reaches the component as a pass-through attribute, so a prop type can't see it.
 *
 * Like Vue's watcher, it logs on mount and again whenever the name goes from present to missing, and not on every
 * render: a ref holds the last result, which also keeps StrictMode's repeated effects from logging twice.
 *
 * @param componentName - shown in the message, e.g. 'DtProgressBar'
 * @param ariaLabel - the aria-label prop
 * @param ariaLabelledby - the aria-labelledby attribute
 */
export function useAccessibleNameWarning (
  componentName: string,
  ariaLabel: string | undefined,
  ariaLabelledby: string | undefined,
): void {
  const hasName = Boolean(String(ariaLabel ?? '').trim() || String(ariaLabelledby ?? '').trim());
  const lastHasName = useRef<boolean | undefined>(undefined);

  useEffect(() => {
    if (lastHasName.current === hasName) return;
    lastHasName.current = hasName;
    if (!hasName && isDevelopment()) {
      console.info(`[Dialtone] ${componentName}: provide aria-label or aria-labelledby for accessibility.`);
    }
  }, [componentName, hasName]);
}

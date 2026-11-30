import { watch } from 'vue';

/**
 * Dev-only: logs when an element has neither a non-blank aria-label nor
 * aria-labelledby. aria-labelledby is a fallthrough attribute, so a prop
 * validator can't see it.
 *
 * @param {string} componentName - shown in the message, e.g. 'DtProgressBar'
 * @param {() => string | undefined} getAriaLabel - getter for the aria-label prop
 * @param {object} attrs - the component's attrs (useAttrs() or setup context attrs)
 */
export function useAccessibleNameWarning (componentName, getAriaLabel, attrs) {
  if (process.env.NODE_ENV === 'production') return;

  // attrs isn't reactive(), but reads through its proxy are tracked: this getter re-runs when attrs change.
  watch(
    () => Boolean(String(getAriaLabel() ?? '').trim() || String(attrs['aria-labelledby'] ?? '').trim()),
    (hasName) => {
      if (!hasName) {
        console.info(`[Dialtone] ${componentName}: provide aria-label or aria-labelledby for accessibility.`);
      }
    },
    { immediate: true },
  );
}

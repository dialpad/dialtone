import { StrictMode } from 'react';
import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAccessibleNameWarning } from './useAccessibleNameWarning';

// dialtone-vue has no test for the composable; these are React-only.
const MESSAGE = '[Dialtone] DtTest: provide aria-label or aria-labelledby for accessibility.';

describe('useAccessibleNameWarning', () => {
  let info: ReturnType<typeof vi.spyOn>;

  const setup = (ariaLabel?: string, ariaLabelledby?: string) =>
    renderHook(
      ({ label, labelledby }: { label?: string; labelledby?: string }) =>
        useAccessibleNameWarning('DtTest', label, labelledby),
      { initialProps: { label: ariaLabel, labelledby: ariaLabelledby }, wrapper: StrictMode },
    );

  beforeEach(() => { info = vi.spyOn(console, 'info').mockImplementation(() => {}); });
  afterEach(() => { vi.restoreAllMocks(); });

  it('logs once on mount when neither is given, even in StrictMode', () => {
    setup();
    expect(info).toHaveBeenCalledTimes(1);
    expect(info).toHaveBeenCalledWith(MESSAGE);
  });

  it.each([
    ['an empty aria-label', ''],
    ['a blank aria-label', '  '],
  ])('logs for %s', (_name, label) => {
    setup(label);
    expect(info).toHaveBeenCalledWith(MESSAGE);
  });

  it('logs for a blank aria-labelledby', () => {
    setup(undefined, ' ');
    expect(info).toHaveBeenCalledWith(MESSAGE);
  });

  it('does not log when aria-label is given', () => {
    setup('Upload progress');
    expect(info).not.toHaveBeenCalled();
  });

  it('does not log when aria-labelledby is given', () => {
    setup(undefined, 'upload-label');
    expect(info).not.toHaveBeenCalled();
  });

  it('logs when the name is removed after mount, and not on other re-renders', () => {
    const { rerender } = setup(undefined, 'upload-label');
    expect(info).not.toHaveBeenCalled();

    rerender({ label: undefined, labelledby: undefined });
    expect(info).toHaveBeenCalledTimes(1);

    rerender({ label: undefined, labelledby: undefined });
    expect(info).toHaveBeenCalledTimes(1);
  });

  it('logs again when a name is given and removed again', () => {
    const { rerender } = setup();
    rerender({ label: 'Upload progress', labelledby: undefined });
    rerender({ label: undefined, labelledby: undefined });
    expect(info).toHaveBeenCalledTimes(2);
  });
});

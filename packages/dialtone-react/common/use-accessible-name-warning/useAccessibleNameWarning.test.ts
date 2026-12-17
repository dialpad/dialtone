import { StrictMode } from 'react';
import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAccessibleNameWarning } from './useAccessibleNameWarning';

const MISSING_NAME_WARNING = '[Dialtone] DtTestHost: provide aria-label or aria-labelledby for accessibility.';

type HostProps = { ariaLabel?: string; ariaLabelledby?: string };

describe('useAccessibleNameWarning Tests', () => {
  let info: ReturnType<typeof vi.spyOn>;

  // aria-label is a prop and aria-labelledby a pass-through attribute, the same split the progress components use.
  const mountHost = (props: HostProps = {}, attrs: { 'aria-labelledby'?: string } = {}) =>
    renderHook(
      ({ ariaLabel, ariaLabelledby }: HostProps) =>
        useAccessibleNameWarning('DtTestHost', ariaLabel, ariaLabelledby),
      {
        initialProps: { ariaLabel: props.ariaLabel, ariaLabelledby: attrs['aria-labelledby'] },
        wrapper: StrictMode,
      },
    );

  beforeEach(() => {
    info = vi.spyOn(console, 'info').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Validation Tests', () => {
    describe('When there is no usable accessible name', () => {
      it.each([
        ['neither aria-label nor aria-labelledby is given', {}, {}],
        ['aria-label is only whitespace', { ariaLabel: '  ' }, {}],
        ['aria-labelledby is only whitespace', {}, { 'aria-labelledby': ' ' }],
      ])('warns with the component name when %s', (_, props, attrs) => {
        mountHost(props, attrs);

        // Once, even though StrictMode repeats effects.
        expect(info).toHaveBeenCalledTimes(1);
        expect(info).toHaveBeenCalledWith(MISSING_NAME_WARNING);
      });
    });

    describe('When aria-label is given', () => {
      it('does not warn', () => {
        mountHost({ ariaLabel: 'Upload progress' });

        expect(info).not.toHaveBeenCalled();
      });
    });

    describe('When aria-labelledby is given', () => {
      it('does not warn', () => {
        mountHost({}, { 'aria-labelledby': 'upload-label' });

        expect(info).not.toHaveBeenCalled();
      });
    });

    describe('When aria-labelledby is removed after mount', () => {
      it('warns', () => {
        const { rerender } = mountHost({}, { 'aria-labelledby': 'upload-label' });
        expect(info).not.toHaveBeenCalled();

        rerender({ ariaLabel: undefined, ariaLabelledby: undefined });

        expect(info).toHaveBeenCalledWith(MISSING_NAME_WARNING);
      });
    });

    // The type is the validator: a non-string label is a type error, and it still mounts.
    describe('When aria-label is not a string', () => {
      it('still mounts', () => {
        // @ts-expect-error ariaLabel is typed as a string
        const props: HostProps = { ariaLabel: false };

        expect(() => mountHost(props)).not.toThrow();
      });
    });
  });

  // React-only: the empty string, re-render behaviour and the removed-then-restored cycle.
  describe('React-only Tests', () => {
    it('warns for an empty aria-label', () => {
      mountHost({ ariaLabel: '' });
      expect(info).toHaveBeenCalledWith(MISSING_NAME_WARNING);
    });

    it('warns when the name is removed after mount, and not on other re-renders', () => {
      const { rerender } = mountHost({}, { 'aria-labelledby': 'upload-label' });
      expect(info).not.toHaveBeenCalled();

      rerender({ ariaLabel: undefined, ariaLabelledby: undefined });
      expect(info).toHaveBeenCalledTimes(1);

      rerender({ ariaLabel: undefined, ariaLabelledby: undefined });
      expect(info).toHaveBeenCalledTimes(1);
    });

    it('warns again when a name is given and removed again', () => {
      const { rerender } = mountHost();
      rerender({ ariaLabel: 'Upload progress', ariaLabelledby: undefined });
      rerender({ ariaLabel: undefined, ariaLabelledby: undefined });
      expect(info).toHaveBeenCalledTimes(2);
    });
  });
});

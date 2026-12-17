import { render } from '@testing-library/react';
import { overflowRowSlots, plainMessage, readVisibleText } from './overflowRow';

// React-only: dialtone-vue has no tests of its own for overflowRow; DtTabGroup's and DtSegmentedControl's cover it.
describe('overflowRow', () => {
  describe('readVisibleText', () => {
    it('reads the text outside aria-hidden content, with element boundaries as spaces', () => {
      const { container } = render(<span>Inbox<span>Unread</span><span aria-hidden="true">12</span></span>);

      expect(readVisibleText(container.firstChild)).toBe('Inbox Unread');
    });
  });

  describe('plainMessage', () => {
    it('drops the bidi isolation marks Fluent puts around placeables', () => {
      expect(plainMessage('More, \u20683\u2069 options')).toBe('More, 3 options');
    });
  });

  describe('overflowRowSlots', () => {
    it('uses the name as the row text when the item has no text of its own', () => {
      expect(overflowRowSlots({}, { name: 'Archived', regionClass: 'region' })).toEqual({ children: 'Archived' });
    });

    it('puts the start and end slots in a region each, rendering icon slots with the row icon size', () => {
      const slots = overflowRowSlots({
        children: 'Groups',
        leading: <b>lead</b>,
        startIcon: ({ iconSize }: { iconSize: string }) => <i data-size={iconSize} />,
        trailing: <u>trail</u>,
      }, { name: 'Groups', regionClass: 'region' });
      const { container } = render(<>{slots.start}{slots.end}</>);

      expect([
        slots.children,
        [...container.querySelectorAll('.region')].map(region => region.innerHTML),
      ]).toEqual(['Groups', ['<b>lead</b><i data-size="200"></i>', '<u>trail</u>']]);
    });
  });
});

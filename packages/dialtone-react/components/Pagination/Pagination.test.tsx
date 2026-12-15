import { act, render, screen, type RenderResult } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { vi } from 'vitest';
import { DtPagination, type DtPaginationProps } from './Pagination';

const MOCK_LOCALIZED_FIRST_PAGE = 'First page';
const MOCK_LOCALIZED_NEXT_PAGE = 'Next page';
const MOCK_LOCALIZED_FIRST_PAGE_NUMBER = 'Page number ⁨1⁩';

const baseProps: DtPaginationProps = {
  totalPages: 5,
  ariaLabel: 'pagination',
};

let mockProps: Partial<DtPaginationProps> = {};

// The parent of Vue's `v-model:active-page` tests: it owns the page and the total, and hands its setters to the test.
interface HostControls {
  page: number;
  total: number;
  setPage: (page: number) => void;
  setTotal: (total: number) => void;
}

interface HostProps {
  initialPage?: number;
  initialTotal?: number;
  /** Pass `activePage`. */
  bindPage?: boolean;
  /** `model` writes the page back, as `v-model` does; `ignore` listens and leaves the page alone. */
  listener?: 'model' | 'ignore';
  /** Called with each page the component reports, before the listener acts on it. */
  onUpdate?: (page: number) => void;
  /** Vue's `@change` handler. */
  onChange?: (controls: HostControls) => void;
  /** Declare `totalPages` before `activePage`. */
  totalFirst?: boolean;
}

function Host ({
  initialPage = 1,
  initialTotal = 5,
  bindPage = true,
  listener = 'model',
  onUpdate,
  onChange,
  totalFirst = false,
  controls,
}: HostProps & { controls: { current: HostControls | null } }) {
  const [page, setPage] = useState(initialPage);
  const [total, setTotal] = useState(initialTotal);
  const current = { page, total, setPage, setTotal };
  controls.current = current;

  const handlers = {
    ariaLabel: 'pagination',
    onActivePageChange: (newPage: number) => {
      onUpdate?.(newPage);
      if (listener === 'model') {
        setPage(newPage);
      }
    },
    onPageChange: onChange ? () => onChange(current) : undefined,
  };
  const activePage = bindPage ? page : undefined;

  return totalFirst
    ? <DtPagination totalPages={total} activePage={activePage} {...handlers} />
    : <DtPagination activePage={activePage} totalPages={total} {...handlers} />;
}

describe('DtPagination Tests', () => {
  let wrapper: RenderResult | undefined;

  // Vue's `updateWrapper` mounts again with the props the test set, so a test replaces the earlier render.
  const updateWrapper = () => {
    wrapper?.unmount();
    wrapper = render(<DtPagination {...baseProps} {...mockProps} />);
  };

  // Vue's `mount(Parent)`: replaces the default render with a parent that binds the page.
  const mountHost = (props: HostProps) => {
    wrapper?.unmount();
    const controls: { current: HostControls | null } = { current: null };
    wrapper = render(<Host {...props} controls={controls} />);
    return controls;
  };

  // The buttons Vue's tests find by their `importance` prop: the one primary page button.
  const activePages = () => screen.getAllByTestId('dt-pagination-page')
    .filter(button => button.classList.contains('d-btn--primary'))
    .map(button => button.textContent);

  const getPrev = () => screen.getByTestId('dt-pagination-prev') as HTMLButtonElement;
  const getNext = () => screen.getByTestId('dt-pagination-next') as HTMLButtonElement;
  const getSeparators = () => screen.queryAllByTestId('dt-pagination-separator');
  // Vue's `findAllComponents(DtButton)`: the prev button, one per page, the next button.
  const getPages = () => screen.getAllByRole('button');

  beforeEach(() => {
    mockProps = {};
    updateWrapper();
  });

  afterEach(() => {
    mockProps = {};
    wrapper = undefined;
  });

  describe('Presentation Tests', () => {
    describe('When rendered with default props', () => {
      it('should not render separator', () => {
        expect(getSeparators()).toHaveLength(0);
      });

      it('should render the component', () => {
        expect(screen.getByRole('navigation', { name: 'pagination' })).toBeInTheDocument();
      });

      it('should render prev button', () => {
        expect(getPrev()).toBeInTheDocument();
      });

      it('should disable prev button', () => {
        expect(getPrev().disabled).toBe(true);
      });

      it('should render next button', () => {
        expect(getNext()).toBeInTheDocument();
      });

      it('should enable next button', () => {
        expect(getNext().disabled).toBe(false);
      });

      it('prev button should have aria-label', () => {
        expect(getPrev()).toHaveAttribute('aria-label', MOCK_LOCALIZED_FIRST_PAGE);
      });

      it('next button should have aria-label', () => {
        expect(getNext()).toHaveAttribute('aria-label', MOCK_LOCALIZED_NEXT_PAGE);
      });

      it('first page should have aria-label', () => {
        expect(getPages()[1]).toHaveAttribute('aria-label', MOCK_LOCALIZED_FIRST_PAGE_NUMBER);
      });
    });

    describe('When rendered with active page', () => {
      it('should render one separators', () => {
        mockProps = {
          totalPages: 10,
          activePage: 9,
        };

        updateWrapper();

        expect(getSeparators()).toHaveLength(1);
      });
    });

    describe('When rendered with more pages', () => {
      it('should render two separators', () => {
        mockProps = {
          totalPages: 15,
          activePage: 7,
          maxVisible: 7,
        };

        updateWrapper();

        expect(getSeparators()).toHaveLength(2);
        // case when maxVisible is even - we round to the nearest odd when active page is in the mid-range
        expect(getPages()).toHaveLength(9);
      });
    });

    describe('When maxVisible is even', () => {
      it('should render less than maxVisible when active page is in mid range', () => {
        mockProps = {
          totalPages: 15,
          activePage: 7,
          maxVisible: 6,
        };

        updateWrapper();

        expect(getPages()).toHaveLength(7);
      });
    });

    describe('When showEdges is false', () => {
      it('shouldn\'t render hidden pages which are the first and last when in middle', () => {
        mockProps = {
          totalPages: 15,
          activePage: 7,
          maxVisible: 5,
          showEdges: false,
        };

        updateWrapper();

        expect(getPages()).toHaveLength(7);
        expect(getPages()[1]).toHaveTextContent('5');
        expect(getPages()[5]).toHaveTextContent('9');
      });

      it('shouldn\'t render hidden pages which is the last page when at start', () => {
        mockProps = {
          totalPages: 15,
          activePage: 1,
          maxVisible: 5,
          showEdges: false,
        };

        updateWrapper();

        expect(getPages()).toHaveLength(7);
        // Numbered pages only: the first and last buttons are prev/next.
        const numbered = getPages().slice(1, -1).map(button => button.textContent);
        expect(numbered).toHaveLength(5);
        expect(numbered).not.toContain('15');
      });

      it('shouldn\'t render hidden pages which is the first page when at end', () => {
        mockProps = {
          totalPages: 15,
          activePage: 14,
          maxVisible: 5,
          showEdges: false,
        };

        updateWrapper();

        expect(getPages()).toHaveLength(7);
        const numbered = getPages().slice(1, -1).map(button => button.textContent);
        expect(numbered).toHaveLength(5);
        expect(numbered).not.toContain('1');
      });
    });
  });

  describe('Interactivity Tests', () => {
    describe('When next button is clicked', () => {
      const onPageChange = vi.fn();

      beforeEach(async () => {
        onPageChange.mockClear();
        mockProps = { onPageChange };
        updateWrapper();
        await userEvent.click(getNext());
      });

      it('should emit change event', () => {
        expect(onPageChange).toHaveBeenCalledWith(2);
      });

      it('should enable prev button', () => {
        expect(getPrev().disabled).toBe(false);
      });

      // Vue reads `wrapper.vm.currentPage`; the current page shows as the one primary button.
      it('should update page value', () => {
        expect(screen.getByRole('button', { name: 'Page number ⁨2⁩' })).toHaveClass('d-btn--primary');
        expect(screen.getByRole('button', { name: MOCK_LOCALIZED_FIRST_PAGE_NUMBER }))
          .not.toHaveClass('d-btn--primary');
      });

      it('should disable prev button and update page', async () => {
        await userEvent.click(getPrev());

        expect(onPageChange).toHaveBeenCalledTimes(2);
        expect(onPageChange).toHaveBeenLastCalledWith(1);
        expect(getPrev().disabled).toBe(true);
        expect(screen.getByRole('button', { name: MOCK_LOCALIZED_FIRST_PAGE_NUMBER })).toHaveClass('d-btn--primary');
      });
    });

    // Vue's `update:activePage` is `onActivePageChange` here.
    describe('update:activePage event', () => {
      it('should emit with the same value as change on next, page number and prev', async () => {
        const onActivePageChange = vi.fn();
        const onPageChange = vi.fn();
        mockProps = { onActivePageChange, onPageChange };
        updateWrapper();

        await userEvent.click(getNext());
        await userEvent.click(screen.getByRole('button', { name: 'Page number ⁨4⁩' }));
        await userEvent.click(getPrev());

        expect(onActivePageChange.mock.calls).toEqual([[2], [4], [3]]);
        expect(onPageChange.mock.calls).toEqual(onActivePageChange.mock.calls);
      });

      it('should keep a clicked page when only totalPages changes', async () => {
        await userEvent.click(screen.getAllByTestId('dt-pagination-page').find(b => b.textContent === '3')!);
        wrapper!.rerender(<DtPagination {...baseProps} totalPages={6} />);

        expect(activePages()).toEqual(['3']);
      });

      it('should keep a clicked page with a static active page and no update listener', async () => {
        const changes: number[] = [];
        mockProps = { activePage: 1, onPageChange: page => changes.push(page) };
        updateWrapper();

        await userEvent.click(getNext());

        expect(changes).toEqual([2]);
        expect(activePages()).toEqual(['2']);
      });

      it('should emit on totalPages shrink with new last page and no change', () => {
        const onActivePageChange = vi.fn();
        const onPageChange = vi.fn();
        mockProps = { onActivePageChange, onPageChange };
        updateWrapper();

        wrapper!.rerender(<DtPagination {...baseProps} {...mockProps} activePage={5} />);
        wrapper!.rerender(<DtPagination {...baseProps} {...mockProps} activePage={5} totalPages={3} />);

        expect(onActivePageChange.mock.calls).toEqual([[3]]);
        expect(onPageChange).not.toHaveBeenCalled();
      });
    });

    // Vue's `v-model:active-page`: a parent that passes `activePage` and writes it back from `onActivePageChange`.
    describe('v-model:active-page', () => {
      it('should sync both ways with a parent', async () => {
        const host = mountHost({});

        await userEvent.click(getNext());
        expect(host.current!.page).toBe(2);

        act(() => host.current!.setPage(4));

        expect(activePages()).toEqual(['4']);
        // The active page is the primary, not the muted, button.
        expect(screen.getByRole('button', { name: 'Page number ⁨4⁩' })).not.toHaveClass('d-btn--muted');
      });

      it('should keep the page and not emit when the total goes to 0 and back', () => {
        const onUpdate = vi.fn();
        const host = mountHost({ initialPage: 3, onUpdate });

        act(() => host.current!.setTotal(0));
        act(() => host.current!.setTotal(5));

        expect(host.current!.page).toBe(3);
        expect(onUpdate).not.toHaveBeenCalled();
      });

      // React batches the parent's updates, so its state changes after the handlers have run; what's checked is the
      // order of the calls, and that the update reaches the parent's page.
      it('should update the bound page before the change event handler runs', async () => {
        const calls: string[] = [];
        const host = mountHost({
          onUpdate: page => calls.push(`update ${page}`),
          onChange: () => calls.push('change'),
        });

        await userEvent.click(getNext());

        expect(calls).toEqual(['update 2', 'change']);
        expect(host.current!.page).toBe(2);
      });

      describe('When the change handler sets the bound page', () => {
        it('should stay on the parent page when the parent rejects the change', async () => {
          const host = mountHost({ onChange: controls => controls.setPage(1) });

          await userEvent.click(getNext());

          expect(host.current!.page).toBe(1);
          expect(activePages()).toEqual(['1']);
        });

        it('should show the page the parent moves to', async () => {
          const host = mountHost({ onChange: controls => controls.setPage(4) });

          await userEvent.click(getNext());

          expect(host.current!.page).toBe(4);
          expect(activePages()).toEqual(['4']);
        });

        it('should stay on the parent page with @update:active-page instead of v-model', async () => {
          const host = mountHost({ onChange: controls => controls.setPage(1) });

          await userEvent.click(getNext());

          expect(host.current!.page).toBe(1);
          expect(activePages()).toEqual(['1']);
        });

        it('should keep the clicked page when the parent listens but passes no active-page', async () => {
          mountHost({ bindPage: false, listener: 'ignore' });

          await userEvent.click(getNext());
          expect(activePages()).toEqual(['2']);

          await act(async () => {});
          expect(activePages()).toEqual(['2']);
        });
      });

      it('should keep the parent page when its change handler restores it and shrinks the total', async () => {
        const onUpdate = vi.fn();
        const host = mountHost({
          initialPage: 2,
          initialTotal: 10,
          onUpdate,
          onChange: controls => {
            controls.setPage(2);
            controls.setTotal(3);
          },
        });

        // click the last page, which is past the new total
        await userEvent.click(screen.getAllByTestId('dt-pagination-page').find(b => b.textContent === '10')!);

        expect(host.current!.page).toBe(2);
        expect(onUpdate).not.toHaveBeenCalledWith(3);
        expect(activePages()).toEqual(['2']);
      });

      it('should clamp from the held page when the total shrinks and the parent holds the page', () => {
        const onUpdate = vi.fn();
        const onChange = vi.fn();
        const host = mountHost({ initialPage: 8, initialTotal: 10, onUpdate, onChange });

        act(() => host.current!.setTotal(3));

        expect(host.current!.page).toBe(3);
        expect(activePages()).toEqual(['3']);
        expect(onUpdate.mock.calls).toEqual([[3]]);
        expect(onChange).not.toHaveBeenCalled();
      });

      it('should keep the clicked page after a change when the parent holds a page past the end', async () => {
        const onUpdate = vi.fn();
        const host = mountHost({ initialPage: 8, initialTotal: 10, listener: 'ignore', onUpdate });

        act(() => host.current!.setTotal(3));
        expect(activePages()).toEqual(['3']);
        expect(host.current!.page).toBe(8);

        await userEvent.click(screen.getAllByTestId('dt-pagination-page').find(b => b.textContent === '2')!);
        expect(activePages()).toEqual(['2']);

        await userEvent.click(getNext());
        expect(onUpdate.mock.lastCall).toEqual([3]);
        expect(activePages()).toEqual(['3']);
      });

      it('should send a page of 0 or less to page 1 when the total changes', () => {
        const host = mountHost({ initialPage: 0, initialTotal: 5 });

        act(() => host.current!.setTotal(6));

        expect(host.current!.page).toBe(1);
      });

      // Resetting the page and shrinking the page count in one update must keep the parent's page, whichever order
      // the attributes are declared in.
      describe.each([
        ['total-pages before v-model:active-page', true],
        ['v-model:active-page before total-pages', false],
      ])('with %s', (_name, totalFirst) => {
        it('should keep a valid parent page when the total shrinks in the same update', () => {
          const host = mountHost({ initialPage: 8, initialTotal: 10, totalFirst });

          act(() => {
            host.current!.setPage(1);
            host.current!.setTotal(3);
          });

          expect(host.current!.page).toBe(1);
          expect(activePages()).toEqual(['1']);
          expect(screen.getByRole('button', { name: MOCK_LOCALIZED_FIRST_PAGE_NUMBER }))
            .not.toHaveClass('d-btn--muted');
        });
      });
    });
  });

  describe('React-only Tests', () => {
    it('should follow activePage when it changes', () => {
      const { rerender } = wrapper!;
      rerender(<DtPagination {...baseProps} activePage={3} />);

      expect(screen.getByRole('button', { name: 'Page number ⁨3⁩' })).toHaveClass('d-btn--primary');
    });

    it('should clamp the current page when totalPages drops below it', () => {
      mockProps = { totalPages: 10, activePage: 9 };
      updateWrapper();
      wrapper!.rerender(<DtPagination {...baseProps} totalPages={4} activePage={9} />);

      expect(getNext().disabled).toBe(true);
      expect(getNext()).toHaveAttribute('aria-label', 'Last page');
    });

    it('should hide the nav when there are no pages, and keep the consumer style otherwise', () => {
      mockProps = { totalPages: 0, style: { color: 'red' } };
      updateWrapper();
      expect(wrapper!.container.querySelector('nav')).toHaveStyle({
        display: 'none',
        color: 'rgb(255, 0, 0)',
      });
    });

    it('should pass className and attributes through to the nav', () => {
      mockProps = { className: 'custom', id: 'pg', 'data-qa': 'my-pagination' } as Partial<DtPaginationProps>;
      updateWrapper();

      const nav = screen.getByTestId('my-pagination');
      expect(nav).toHaveClass('d-pagination', 'custom');
      expect(nav).toHaveAttribute('id', 'pg');
    });
  });
});

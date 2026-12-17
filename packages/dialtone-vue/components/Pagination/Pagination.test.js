import { mount } from '@vue/test-utils';
import { ref } from 'vue';
import DtPagination from './Pagination.vue';
import { DtButton } from '@/components/Button';

const MOCK_LOCALIZED_FIRST_PAGE = `First page`;
const MOCK_LOCALIZED_NEXT_PAGE = `Next page`;
const MOCK_LOCALIZED_FIRST_PAGE_NUMBER = `Page number \u20681\u2069`;

const baseProps = {
  totalPages: 5,
  ariaLabel: 'pagination',
};

let mockProps = {};

describe('DtPagination Tests', () => {
  let wrapper;
  let prev;
  let next;
  let separators;
  let pages;

  const updateWrapper = () => {
    wrapper = mount(DtPagination, {
      propsData: { ...baseProps, ...mockProps },
    });

    prev = wrapper.find('[data-qa="dt-pagination-prev"]');
    next = wrapper.find('[data-qa="dt-pagination-next"]');
    separators = wrapper.findAll('[data-qa="dt-pagination-separator"]');
    pages = wrapper.findAllComponents(DtButton);
  };

  beforeEach(() => {
    updateWrapper();
  });

  afterEach(() => {
    mockProps = {};
  });

  describe('Presentation Tests', () => {
    describe('When rendered with default props', () => {
      it('should not render separator', () => {
        expect(separators.length).toBe(0);
      });

      it('should render the component', () => {
        expect(wrapper.exists()).toBe(true);
      });

      it('should render prev button', () => {
        expect(prev.exists()).toBeTruthy();
      });

      it('should disable prev button', () => {
        expect(prev.element.disabled).toBe(true);
      });

      it('should render next button', () => {
        expect(next.exists()).toBeTruthy();
      });

      it('should enable next button', () => {
        expect(next.element.disabled).toBe(false);
      });

      it('prev button should have aria-label', () => {
        expect(prev.attributes('aria-label')).toBe(MOCK_LOCALIZED_FIRST_PAGE);
      });

      it('next button should have aria-label', () => {
        expect(next.attributes('aria-label')).toBe(MOCK_LOCALIZED_NEXT_PAGE);
      });

      it('first page should have aria-label', () => {
        expect(pages.at(1).attributes('aria-label')).toBe(MOCK_LOCALIZED_FIRST_PAGE_NUMBER);
      });
    });

    describe('When rendered with active page', () => {
      it('should render one separators', () => {
        mockProps = {
          totalPages: 10,
          activePage: 9,
        };

        updateWrapper();

        expect(separators.length).toBe(1);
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

        expect(separators.length).toBe(2);
        // case when maxVisible is even - we round to the nearest odd when active page is in the mid-range
        expect(pages.length).toBe(9);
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

        expect(pages.length).toBe(7);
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

        expect(pages.length).toBe(7);
        expect(pages.at(1).text()).toBe('5');
        expect(pages.at(5).text()).toBe('9');
      });

      it('shouldn\'t render hidden pages which is the last page when at start', () => {
        mockProps = {
          totalPages: 15,
          activePage: 1,
          maxVisible: 5,
          showEdges: false,
        };

        updateWrapper();

        expect(pages.length).toBe(7);
        expect(pages.at(6).text()).not.toBe('15');
      });

      it('shouldn\'t render hidden pages which is the first page when at end', () => {
        mockProps = {
          totalPages: 15,
          activePage: 14,
          maxVisible: 5,
          showEdges: false,
        };

        updateWrapper();

        expect(pages.length).toBe(7);
        expect(pages.at(0).text()).not.toBe('1');
      });
    });
  });

  describe('Interactivity Tests', () => {
    describe('When next button is clicked', () => {
      beforeEach(async () => {
        await next.trigger('click');
      });

      it('should emit change event', () => {
        expect('change' in wrapper.emitted()).toBeTruthy();
      });

      it('should enable prev button', () => {
        expect(prev.element.disabled).toBe(false);
      });

      it('should update page value', () => {
        expect(wrapper.vm.currentPage).toBe(2);
      });

      it('should disable prev button and update page', async () => {
        await prev.trigger('click');

        expect('change' in wrapper.emitted()).toBeTruthy();
        expect(prev.element.disabled).toBe(true);
        expect(wrapper.vm.currentPage).toBe(1);
      });
    });
    describe('update:activePage event', () => {
      it('should emit with the same value as change on next, page number and prev', async () => {
        await next.trigger('click');
        await wrapper.findAllComponents(DtButton).find(b => b.text() === '4').trigger('click');
        await prev.trigger('click');
        const change = wrapper.emitted('change');
        const update = wrapper.emitted('update:activePage');
        expect(update).toEqual([[2], [4], [3]]);
        expect(change).toEqual(update);
      });

      it('should keep a clicked page when only totalPages changes', async () => {
        await wrapper.findAll('[data-qa="dt-pagination-page"]').find(b => b.text() === '3').trigger('click');
        await wrapper.setProps({ totalPages: 6 });
        const active = wrapper.findAllComponents('[data-qa="dt-pagination-page"]')
          .filter(b => b.props('importance') === 'primary');
        expect(active.map(b => b.text())).toEqual(['3']);
      });

      it('should keep a clicked page with a static active page and no update listener', async () => {
        const changes = [];
        const Parent = {
          components: { DtPagination },
          setup: () => ({ onChange: (value) => changes.push(value) }),
          template: '<dt-pagination :active-page="1" :total-pages="5" aria-label="pagination" @change="onChange" />',
        };
        const parent = mount(Parent);
        await parent.find('[data-qa="dt-pagination-next"]').trigger('click');
        await parent.vm.$nextTick();
        await parent.vm.$nextTick();
        const active = parent.findAllComponents('[data-qa="dt-pagination-page"]')
          .filter(b => b.props('importance') === 'primary');
        expect(changes).toEqual([2]);
        expect(active.map(b => b.text())).toEqual(['2']);
      });

      it('should emit on totalPages shrink with new last page and no change', async () => {
        await wrapper.setProps({ activePage: 5 });
        await wrapper.setProps({ totalPages: 3 });
        expect(wrapper.emitted('update:activePage')).toEqual([[3]]);
        expect(wrapper.emitted('change')).toBeUndefined();
      });
    });

    describe('v-model:active-page', () => {
      it('should sync both ways with a parent', async () => {
        const page = ref(1);
        const Parent = {
          components: { DtPagination },
          setup: () => ({ page }),
          template: '<dt-pagination v-model:active-page="page" :total-pages="5" aria-label="pagination" />',
        };
        const parent = mount(Parent);
        const pageBtns = () => parent.findAllComponents('[data-qa="dt-pagination-page"]');
        await parent.find('[data-qa="dt-pagination-next"]').trigger('click');
        expect(page.value).toBe(2);
        page.value = 4;
        await parent.vm.$nextTick();
        const active = pageBtns().filter(b => b.props('importance') === 'primary');
        expect(active.map(b => b.text())).toEqual(['4']);
        expect(active[0].props('kind')).toBe('default');
      });

      it('should keep the page and not emit when the total goes to 0 and back', async () => {
        const page = ref(3);
        const total = ref(5);
        const Parent = {
          components: { DtPagination },
          setup: () => ({ page, total }),
          template: '<dt-pagination v-model:active-page="page" :total-pages="total" aria-label="pagination" />',
        };
        const parent = mount(Parent);
        total.value = 0;
        await parent.vm.$nextTick();
        total.value = 5;
        await parent.vm.$nextTick();
        await parent.vm.$nextTick();
        expect(page.value).toBe(3);
        expect(parent.findComponent(DtPagination).emitted('update:activePage')).toBeUndefined();
      });

      it('should update the bound page before the change event handler runs', async () => {
        const page = ref(1);
        const seen = [];
        const Parent = {
          components: { DtPagination },
          setup: () => ({ page, onChange: (value) => seen.push([value, page.value]) }),
          template: '<dt-pagination v-model:active-page="page" :total-pages="5" aria-label="pagination" @change="onChange" />',
        };
        const parent = mount(Parent);
        await parent.find('[data-qa="dt-pagination-next"]').trigger('click');
        expect(seen).toEqual([[2, 2]]);
      });

      describe('When the change handler sets the bound page', () => {
        const mountWithChange = (onChange) => {
          const page = ref(1);
          const Parent = {
            components: { DtPagination },
            setup: () => ({ page, onChange: () => onChange(page) }),
            template: '<dt-pagination v-model:active-page="page" :total-pages="5" aria-label="pagination" @change="onChange" />',
          };
          return { page, parent: mount(Parent) };
        };
        const activePages = (parent) => parent.findAllComponents('[data-qa="dt-pagination-page"]')
          .filter(b => b.props('importance') === 'primary')
          .map(b => b.text());

        it('should stay on the parent page when the parent rejects the change', async () => {
          const { page, parent } = mountWithChange((p) => { p.value = 1; });
          await parent.find('[data-qa="dt-pagination-next"]').trigger('click');
          await parent.vm.$nextTick();
          expect(page.value).toBe(1);
          expect(activePages(parent)).toEqual(['1']);
        });

        it('should show the page the parent moves to', async () => {
          const { page, parent } = mountWithChange((p) => { p.value = 4; });
          await parent.find('[data-qa="dt-pagination-next"]').trigger('click');
          await parent.vm.$nextTick();
          expect(page.value).toBe(4);
          expect(activePages(parent)).toEqual(['4']);
        });

        it('should stay on the parent page with @update:active-page instead of v-model', async () => {
          const page = ref(1);
          const Parent = {
            components: { DtPagination },
            setup: () => ({ page, onUpdate: (value) => { page.value = value; }, onChange: () => { page.value = 1; } }),
            template: '<dt-pagination :active-page="page" :total-pages="5" aria-label="pagination" @update:active-page="onUpdate" @change="onChange" />',
          };
          const parent = mount(Parent);
          await parent.find('[data-qa="dt-pagination-next"]').trigger('click');
          await parent.vm.$nextTick();
          expect(page.value).toBe(1);
          expect(activePages(parent)).toEqual(['1']);
        });

        it('should keep the clicked page when the parent listens but passes no active-page', async () => {
          const Parent = {
            components: { DtPagination },
            setup: () => ({ onUpdate: () => {} }),
            template: '<dt-pagination :total-pages="5" aria-label="pagination" @update:active-page="onUpdate" />',
          };
          const parent = mount(Parent);
          await parent.find('[data-qa="dt-pagination-next"]').trigger('click');
          expect(activePages(parent)).toEqual(['2']);
          await parent.vm.$nextTick();
          await parent.vm.$nextTick();
          expect(activePages(parent)).toEqual(['2']);
        });
      });

      it('should keep the parent page when its change handler restores it and shrinks the total', async () => {
        const page = ref(2);
        const total = ref(10);
        const emitted = [];
        const Parent = {
          components: { DtPagination },
          setup: () => ({
            page,
            total,
            onUpdate: (value) => { emitted.push(value); page.value = value; },
            onChange: () => { page.value = 2; total.value = 3; },
          }),
          template: '<dt-pagination :active-page="page" :total-pages="total" aria-label="pagination" @update:active-page="onUpdate" @change="onChange" />',
        };
        const parent = mount(Parent);
        // click the last page, which is past the new total
        const lastPageBtn = parent.findAll('[data-qa="dt-pagination-page"]').find(b => b.text() === '10');
        await lastPageBtn.trigger('click');
        await parent.vm.$nextTick();
        await parent.vm.$nextTick();
        await parent.vm.$nextTick();
        expect(page.value).toBe(2);
        expect(emitted).not.toContain(3);
        const active = parent.findAllComponents('[data-qa="dt-pagination-page"]')
          .filter(b => b.props('importance') === 'primary');
        expect(active.map(b => b.text())).toEqual(['2']);
      });

      it('should clamp from the held page when the total shrinks and the parent holds the page', async () => {
        const page = ref(8);
        const total = ref(10);
        const Parent = {
          components: { DtPagination },
          setup: () => ({ page, total, onChange: () => {} }),
          template: '<dt-pagination v-model:active-page="page" :total-pages="total" aria-label="pagination" @change="onChange" />',
        };
        const parent = mount(Parent);
        total.value = 3;
        await parent.vm.$nextTick();
        await parent.vm.$nextTick();
        await parent.vm.$nextTick();
        const pagination = parent.findComponent(DtPagination);
        const active = parent.findAllComponents('[data-qa="dt-pagination-page"]')
          .filter(b => b.props('importance') === 'primary');
        expect(page.value).toBe(3);
        expect(active.map(b => b.text())).toEqual(['3']);
        expect(pagination.emitted('update:activePage')).toEqual([[3]]);
        expect(pagination.emitted('change')).toBeUndefined();
      });

      it('should keep the clicked page after a change when the parent holds a page past the end', async () => {
        const page = ref(8);
        const total = ref(10);
        const Parent = {
          components: { DtPagination },
          setup: () => ({ page, total, onUpdate: () => {} }),
          template: '<dt-pagination :active-page="page" :total-pages="total" aria-label="pagination" @update:active-page="onUpdate" />',
        };
        const parent = mount(Parent);
        const shown = () => parent.findAllComponents('[data-qa="dt-pagination-page"]')
          .filter(b => b.props('importance') === 'primary').map(b => b.text());
        total.value = 3;
        await parent.vm.$nextTick();
        await parent.vm.$nextTick();
        await parent.vm.$nextTick();
        expect(shown()).toEqual(['3']);
        expect(page.value).toBe(8);

        await parent.findAll('[data-qa="dt-pagination-page"]').find(b => b.text() === '2').trigger('click');
        await parent.vm.$nextTick();
        await parent.vm.$nextTick();
        expect(shown()).toEqual(['2']);

        await parent.find('[data-qa="dt-pagination-next"]').trigger('click');
        await parent.vm.$nextTick();
        await parent.vm.$nextTick();
        const updates = parent.findComponent(DtPagination).emitted('update:activePage');
        expect(updates[updates.length - 1]).toEqual([3]);
        expect(shown()).toEqual(['3']);
      });

      it('should send a page of 0 or less to page 1 when the total changes', async () => {
        const page = ref(0);
        const total = ref(5);
        const Parent = {
          components: { DtPagination },
          setup: () => ({ page, total }),
          template: '<dt-pagination v-model:active-page="page" :total-pages="total" aria-label="pagination" />',
        };
        const parent = mount(Parent);
        total.value = 6;
        await parent.vm.$nextTick();
        await parent.vm.$nextTick();
        expect(page.value).toBe(1);
      });

      // Resetting the page and shrinking the page count in one update must keep the parent's page,
      // whichever order the attributes are declared in.
      describe.each([
        ['total-pages before v-model:active-page',
          '<dt-pagination :total-pages="total" v-model:active-page="page" aria-label="pagination" />'],
        ['v-model:active-page before total-pages',
          '<dt-pagination v-model:active-page="page" :total-pages="total" aria-label="pagination" />'],
      ])('with %s', (_name, template) => {
        it('should keep a valid parent page when the total shrinks in the same update', async () => {
          const page = ref(8);
          const total = ref(10);
          const Parent = {
            components: { DtPagination },
            setup: () => ({ page, total }),
            template,
          };
          const parent = mount(Parent);
          page.value = 1;
          total.value = 3;
          await parent.vm.$nextTick();
          await parent.vm.$nextTick();
          expect(page.value).toBe(1);
          const active = parent.findAllComponents('[data-qa="dt-pagination-page"]')
            .filter(b => b.props('importance') === 'primary');
          expect(active.map(b => b.text())).toEqual(['1']);
          expect(active[0].props('kind')).toBe('default');
        });
      });
    });
  });
});

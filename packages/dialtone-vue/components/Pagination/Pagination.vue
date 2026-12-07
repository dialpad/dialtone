<template>
  <nav
    v-show="totalPages > 0"
    :aria-label="ariaLabel"
    class="d-pagination"
  >
    <dt-button
      class="d-pagination__button"
      data-qa="dt-pagination-prev"
      :aria-label="prevAriaLabel"
      kind="muted"
      importance="clear"
      :disabled="isFirstPage"
      @click="changePage(currentPage - 1)"
    >
      <template #startIcon>
        <dt-icon-chevron-left
          size="300"
        />
      </template>
    </dt-button>
    <div
      v-for="(page, index) in pages"
      :key="`page-${page}-${index}`"
      :class="{ 'd-pagination__separator': isNaN(Number(page)) }"
    >
      <!-- eslint-disable vue/no-bare-strings-in-template -->
      <div
        v-if="isNaN(Number(page))"
        class="d-pagination__separator-icon"
        data-qa="dt-pagination-separator"
      >
        <dt-icon-more-horizontal
          size="300"
        />
        <!-- … -->
      </div>
      <dt-button
        v-else
        class="d-pagination__item"
        data-qa="dt-pagination-page"
        :aria-label="pageNumberAriaLabel(page)"
        :kind="currentPage === page ? 'default' : 'muted'"
        :importance="currentPage === page ? 'primary' : 'clear'"
        label-class="d-pagination__item-label"
        @click="changePage(page)"
      >
        {{ page }}
      </dt-button>
    </div>
    <dt-button
      class="d-pagination__button"
      data-qa="dt-pagination-next"
      :aria-label="nextAriaLabel"
      :disabled="isLastPage"
      kind="muted"
      importance="clear"
      @click="changePage(currentPage + 1)"
    >
      <template #startIcon>
        <dt-icon-chevron-right
          size="300"
        />
      </template>
    </dt-button>
  </nav>
</template>

<script>
import { DtButton } from '@/components/Button';
import { DtIconChevronLeft, DtIconChevronRight, DtIconMoreHorizontal } from '@dialpad/dialtone-icons/vue';
import { DialtoneLocalization } from '@/localization';

/**
 * Pagination allows you to divide large amounts of content into smaller chunks across multiple pages.
 * @see https://dialtone.dialpad.com/components/pagination.html
 */
export default {
  name: 'DtPagination',

  components: {
    DtButton,
    DtIconChevronLeft,
    DtIconChevronRight,
    DtIconMoreHorizontal,
  },

  props: {
    /**
     * Descriptive label for the pagination content.
     */
    ariaLabel: {
      type: String,
      required: true,
    },

    /**
     * The total number of the pages
     */
    totalPages: {
      type: Number,
      required: true,
    },

    /**
     * The active current page in the list of pages, defaults to the first page.
     * Supports `v-model:active-page`.
     */
    activePage: {
      type: Number,
      default: 1,
    },

    /**
     * Determines the max pages to be shown in the list. Using an odd number is recommended.
     * If an even number is given, then it will be rounded down to the nearest odd number to always
     * keep current page in the middle when current page is in the mid-range.
     */
    maxVisible: {
      type: Number,
      default: 5,
    },

    /**
     * Shows the first and last page buttons when not near the edges.
     * Set to false when your backend does not support offset and you can only use cursor based pagination.
     */
    showEdges: {
      type: Boolean,
      default: true,
    },

  },

  emits: [
    /**
     * Page change event
     *
     * @event change
     * @type {Number}
     */
    'change',

    /**
     * Active page update event, enables `v-model:active-page`.
     * Emitted before `change`. Also emitted (without `change`) when `total-pages` changes to a positive number:
     * with the new last page if the active page is past it, or with page 1 if the active page is 0 or less.
     * Not emitted when `total-pages` becomes 0, or if the page the parent holds is valid for the new total.
     * With `active-page` bound and a listener for `update:activePage` (as `v-model:active-page` sets up),
     * the component shows the page its parent holds after a page change, when that page is from 1 to `total-pages`.
     *
     * @event update:activePage
     * @type {Number}
     */
    'update:activePage',
  ],

  data () {
    return {
      currentPage: this.activePage,
      i18n: new DialtoneLocalization(),
    };
  },

  computed: {
    isFirstPage () {
      return this.currentPage === 1;
    },

    isLastPage () {
      return this.currentPage === this.totalPages;
    },

    // eslint-disable-next-line complexity
    pages () {
      if (this.maxVisible === 0) {
        return [];
      }
      if (this.totalPages <= this.maxVisible) {
        return this.range(1, this.totalPages);
      }

      let start = this.maxVisible - 1;
      let end = this.totalPages - start + 1;

      // if showEdges is false, modify the start and
      // end to account for the hidden edge pages
      if (!this.showEdges) {
        start = start + 1;
        end = end - 1;
      }

      if (this.currentPage < start) {
        const pages = [...this.range(1, start), '...'];
        if (this.showEdges) {
          // add last page to the end
          pages.push(this.totalPages);
        }
        return pages;
      }

      if (this.currentPage > end) {
        const pages = ['...', ...this.range(end, this.totalPages)];
        if (this.showEdges) {
          // add first page to the beginning
          pages.unshift(1);
        }
        return pages;
      }

      // rounding to the nearest odd according to the maxlength to always show the page number in the middle.
      const total = this.maxVisible - (3 - this.maxVisible % 2);
      const centerIndex = Math.floor(total / 2);
      let left = this.currentPage - centerIndex;
      let right = this.currentPage + centerIndex;

      // if showEdges is false, modify the left and right to account for the hidden edge pages
      if (!this.showEdges) {
        left = left - 1;
        right = right + 1;
      }

      const pages = ['...', ...this.range(left, right), '...'];
      if (this.showEdges) {
        return [1, ...pages, this.totalPages];
      }
      return pages;
    },

    prevAriaLabel () {
      return this.isFirstPage ? this.i18n.$t('DIALTONE_PAGINATION_FIRST_PAGE') : this.i18n.$t('DIALTONE_PAGINATION_PREVIOUS_PAGE');
    },

    nextAriaLabel () {
      return this.isLastPage ? this.i18n.$t('DIALTONE_PAGINATION_LAST_PAGE') : this.i18n.$t('DIALTONE_PAGINATION_NEXT_PAGE');
    },

    pageNumberAriaLabel () {
      return (page) => {
        return page === this.totalPages ? `${this.i18n.$t('DIALTONE_PAGINATION_LAST_PAGE')} ${page}` : `${this.i18n.$t('DIALTONE_PAGINATION_PAGE_NUMBER', { page })}`;
      };
    },
  },

  created () {
    // A single watcher sees activePage and totalPages together. Separate watchers run in
    // template-attribute order, so a clamp could read a stale currentPage and emit over
    // the page the parent supplied in the same update. When the parent holds the page, the
    // clamp works from that page, not from a clicked page the parent has since put back.
    this.$watch(
      () => [this.activePage, this.totalPages],
      ([page, pages], [oldPage, oldPages]) => {
        if (page !== oldPage || this.parentHoldsActivePage()) {
          this.currentPage = page;
        }
        if (pages !== oldPages && pages > 0 && (this.currentPage > pages || this.currentPage <= 0)) {
          this.currentPage = this.currentPage > pages ? pages : 1;
          this.$emit('update:activePage', this.currentPage);
        }
      },
    );
  },

  methods: {
    range (from, to) {
      const range = [];
      from = from > 0 ? from : 1;
      for (let i = from; i <= to; i++) {
        range.push(i);
      }
      return range;
    },

    changePage (page) {
      this.currentPage = page;
      this.$emit('update:activePage', this.currentPage);
      this.$emit('change', this.currentPage);
      // A parent that binds the page can reject or replace it in its handlers. If its page ends
      // up where it was, the activePage watcher does not run, so show the parent's page once
      // its updates have settled, unless it is outside 1..totalPages (then keep the clicked page).
      if (this.parentHoldsActivePage()) {
        this.$nextTick(() => {
          if (this.activePage >= 1 && this.activePage <= this.totalPages) {
            this.currentPage = this.activePage;
          }
        });
      }
    },

    // True when the parent both passes a page and listens for its updates. Templates compile
    // v-model:active-page, @update:active-page and @update:activePage to onUpdate:activePage;
    // Vue's emit also accepts onUpdate:active-page from render functions. A bound page is the
    // vnode prop activePage or active-page (v-model:active-page compiles to the latter).
    parentHoldsActivePage () {
      const props = this.$.vnode.props || {};
      const hasListener = Boolean(props['onUpdate:activePage'] || props['onUpdate:active-page']);
      const hasPage = props.activePage !== undefined || props['active-page'] !== undefined;
      return hasListener && hasPage;
    },
  },
};
</script>

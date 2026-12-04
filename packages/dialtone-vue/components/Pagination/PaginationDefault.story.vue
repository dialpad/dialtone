<template>
  <dt-pagination
    :aria-label="$attrs.ariaLabel"
    :total-pages="$attrs.totalPages"
    :active-page="page"
    :max-visible="$attrs.maxVisible"
    :show-edges="$attrs.showEdges"
    @change="$attrs.onChange"
    @update:active-page="updatePage"
  />
</template>

<script>
import DtPagination from './Pagination.vue';

export default {
  name: 'DtPaginationDefault',
  components: { DtPagination },

  props: {
    activePage: {
      type: Number,
      default: 1,
    },
  },

  data () {
    return {
      page: this.activePage,
    };
  },

  watch: {
    activePage (page) {
      this.page = page;
    },
  },

  methods: {
    // Feed the new page back, as v-model:active-page does in the snippet.
    updatePage (page) {
      this.page = page;
      this.$attrs['onUpdate:activePage']?.(page);
    },
  },
};
</script>

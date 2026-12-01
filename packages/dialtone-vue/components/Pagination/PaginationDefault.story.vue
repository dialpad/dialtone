<template>
  <dt-pagination
    :aria-label="$attrs.ariaLabel"
    :total-pages="$attrs.totalPages"
    :active-page="$attrs.activePage"
    :max-visible="$attrs.maxVisible"
    :show-edges="$attrs.showEdges"
    @change="$attrs.onChange"
    @update:active-page="$attrs['onUpdate:activePage']"
  />
</template>

<script>
import DtPagination from './Pagination.vue';

export default {
  name: 'DtPaginationDefault',
  components: { DtPagination },
};
</script>

<template>
  <div class="d-d-flex d-fd-column d-g-300">
    <dt-breadcrumbs aria-label="Slotted router breadcrumbs">
      <dt-breadcrumb-item
        to="/settings/team"
        label="Team (navigates)"
      />
      <dt-breadcrumb-item
        to="/settings/team"
        label="Team (cancelled)"
        @click.capture.prevent="cancelledCount++"
      />
    </dt-breadcrumbs>
    <dt-breadcrumbs
      aria-label="Array router breadcrumbs"
      :breadcrumbs="[{ to: { name: 'team' }, label: 'Team (replaces)', replace: true }]"
    />
    <p data-qa="router-destinations-route">
      Current route: {{ $route.fullPath }}
    </p>
    <p data-qa="router-destinations-cancelled">
      Cancelled clicks: {{ cancelledCount }}
    </p>
    <div>
      <dt-button
        importance="outlined"
        @click="$router.back()"
      >
        Back
      </dt-button>
    </div>
  </div>
</template>

<script>
import DtBreadcrumbs from './Breadcrumbs.vue';
import DtBreadcrumbItem from './BreadcrumbItem.vue';
import { DtButton } from '@/components/Button';

export default {
  name: 'DtBreadcrumbsRouterDestinations',
  components: { DtBreadcrumbs, DtBreadcrumbItem, DtButton },

  data () {
    return {
      cancelledCount: 0,
    };
  },
};
</script>

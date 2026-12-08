<template>
  <nav aria-label="Workspace">
    <ul>
      <li>
        <dt-list-item
          to="/inbox"
          navigation-type="tab"
        >
          <template #start>
            <dt-icon-inbox size="300" />
          </template>
          Inbox
        </dt-list-item>
      </li>
      <li>
        <dt-list-item
          to="/contacts"
          navigation-type="tab"
        >
          <template #start>
            <dt-icon-users size="300" />
          </template>
          Contacts
        </dt-list-item>
      </li>
      <li>
        <dt-list-item
          href="https://dialtone.dialpad.com"
          target="_blank"
          rel="noopener noreferrer"
          navigation-type="tab"
        >
          <template #start>
            <dt-icon-external-link size="300" />
          </template>
          Dialtone documentation
        </dt-list-item>
      </li>
    </ul>
  </nav>
</template>

<script>
import DtListItem from './ListItem.vue';
import { DtIconInbox, DtIconUsers, DtIconExternalLink } from '@dialpad/dialtone-icons/vue';

export default {
  name: 'DtListItemLinks',
  components: { DtListItem, DtIconInbox, DtIconUsers, DtIconExternalLink },
};
</script>

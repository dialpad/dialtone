<template>
  <dt-stack
    direction="row"
    gap="500"
    align="start"
  >
    <dt-dropdown
      :visibility-change-callback="$attrs.visibilityChangeCallback"
    >
      <template #anchor="anchorAttrs">
        <dt-button
          :aria-expanded="anchorAttrs['aria-expanded']"
          :aria-controls="anchorAttrs['aria-controls']"
          :aria-haspopup="anchorAttrs['aria-haspopup']"
        >
          Account
        </dt-button>
      </template>
      <template #list="{ close }">
        <dt-list-item
          role="menuitem"
          navigation-type="arrow-keys"
          to="/profile"
          @click="close"
        >
          Profile
        </dt-list-item>
        <dt-list-item
          role="menuitem"
          navigation-type="arrow-keys"
          to="/settings"
          @click="close"
        >
          Settings
        </dt-list-item>
        <dt-list-item
          role="menuitem"
          navigation-type="arrow-keys"
          href="https://dialtone.dialpad.com"
          target="_blank"
          rel="noopener noreferrer"
          @click="close"
        >
          Dialtone documentation
        </dt-list-item>
        <dt-list-item
          role="menuitem"
          navigation-type="arrow-keys"
          to="/billing"
          disabled
          aria-describedby="link-rows-billing-reason"
        >
          Billing
          <template #subtitle>
            <span
              id="link-rows-billing-reason"
              aria-hidden="true"
            >Only owners can see billing</span>
          </template>
        </dt-list-item>
        <dt-dropdown-separator />
        <dt-list-item
          role="menuitem"
          navigation-type="arrow-keys"
          @click="signOut(close)"
        >
          Sign out
        </dt-list-item>
      </template>
    </dt-dropdown>
    <p role="status">
      {{ status }}
    </p>
  </dt-stack>
</template>

<script>
import { DtDropdown, DtDropdownSeparator } from './index';
import { DtListItem } from '@/components/ListItem';
import { DtStack } from '@/components/Stack';
import { DtButton } from '@/components/Button';

export default {
  name: 'DtDropdownLinkRows',
  components: { DtStack, DtDropdown, DtDropdownSeparator, DtListItem, DtButton },
  data () {
    return { signedOut: false };
  },

  computed: {
    status () {
      return this.signedOut ? 'Signed out' : `Route: ${this.$route.fullPath}`;
    },
  },

  methods: {
    signOut (close) {
      this.signedOut = true;
      close();
    },
  },
};
</script>

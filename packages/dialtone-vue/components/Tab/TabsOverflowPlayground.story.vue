<template>
  <dt-stack gap="400">
    <dt-stack
      direction="row"
      gap="200"
      class="d-ai-center d-fw-wrap"
    >
      <span class="d-fc-tertiary d-fs-100">Container</span>
      <dt-button
        v-for="preset in presets"
        :key="preset.name"
        size="xs"
        importance="outlined"
        kind="muted"
        :active="activePreset === preset.name"
        @click="applyPreset(preset)"
      >
        {{ preset.name }}
      </dt-button>
      <span class="d-fc-tertiary d-fs-100">or drag the box's corner.</span>
    </dt-stack>

    <div
      ref="container"
      class="d-ba d-bc-default d-bar-200 d-p-200"
      :style="containerStyle"
      :dir="$attrs.rtl ? 'rtl' : undefined"
      data-qa="tabs-overflow-playground-container"
    >
      <dt-tab-group
        ref="group"
        :key="groupKey"
        label="Workspace views"
        :overflow="$attrs.overflow === 'unset' ? undefined : $attrs.overflow"
        :orientation="$attrs.orientation"
        :size="$attrs.size"
        :spread="$attrs.spread"
        :selected="selected"
        :class="{ 'd-h100p': $attrs.orientation === 'vertical' }"
        @change="onChange"
      >
        <template #tabs>
          <dt-tab
            v-for="tab in tabs"
            :id="tab.id"
            :key="tab.id"
            :panel-id="tab.panelId"
            :disabled="tab.disabled"
            :href="tab.href"
          >
            <template
              v-if="tab.icon"
              #startIcon="{ iconSize }"
            >
              <dt-icon
                :name="tab.icon"
                :size="iconSize"
              />
            </template>
            {{ tab.label }}
            <template
              v-if="tab.count"
              #trailing
            >
              <dt-badge
                kind="count"
                :text="tab.count"
              />
            </template>
          </dt-tab>
        </template>
        <template
          v-if="$attrs.trigger === 'count'"
          #overflow="{ count }"
        >
          <dt-tab-overflow>
            More <span
              class="d-fc-tertiary"
              aria-hidden="true"
            >{{ count > 9 ? '9+' : count }}</span>
            <template #endIcon="{ iconSize }">
              <dt-icon
                name="chevron-down"
                :size="iconSize"
              />
            </template>
          </dt-tab-overflow>
        </template>
        <template
          v-else-if="$attrs.trigger === 'kebab'"
          #overflow="{ count }"
        >
          <dt-tab-overflow :label="`More tabs, ${count} hidden`">
            <template #startIcon="{ iconSize }">
              <dt-icon
                name="more-horizontal"
                :size="iconSize"
              />
            </template>
          </dt-tab-overflow>
        </template>
        <template
          v-else-if="$attrs.trigger === 'unread'"
          #overflow="{ count, hiddenTabs }"
        >
          <dt-tab-overflow :label="unreadName(count, hiddenTabs)">
            More
            <template
              v-if="unread(hiddenTabs)"
              #trailing
            >
              <dt-badge
                kind="count"
                type="bulletin"
                aria-hidden="true"
                :text="String(unread(hiddenTabs))"
              />
            </template>
            <template #endIcon="{ iconSize }">
              <dt-icon
                name="chevron-down"
                :size="iconSize"
              />
            </template>
          </dt-tab-overflow>
        </template>
        <dt-tab-panel
          v-for="tab in tabs"
          :id="tab.panelId"
          :key="tab.id"
          :tab-id="tab.id"
        >
          <p class="d-p-200">
            {{ tab.label }}
          </p>
        </dt-tab-panel>
      </dt-tab-group>
    </div>

    <dl
      class="d-d-flex d-fd-column d-g-50 d-fs-100"
      data-qa="tabs-overflow-playground-readout"
    >
      <div
        v-for="row in readoutRows"
        :key="row.term"
        class="d-d-flex d-g-100"
      >
        <dt class="d-fc-tertiary">
          {{ row.term }}
        </dt>
        <dd>{{ row.value }}</dd>
      </div>
    </dl>
  </dt-stack>
</template>

<script>
import { DtTabGroup, DtTab, DtTabPanel, DtTabOverflow } from './';
import { DtStack } from '../Stack';
import { DtButton } from '../Button';
import { DtIcon } from '../Icon';
import { DtBadge } from '../Badge';
import { buildTabs, selectedPanelId } from './TabsOverflowStoryConstants';

// The readout is story code: it reads the rendered DOM, so it shows what a person sees, not the group's internals.
const PRESETS = [
  { name: 'Narrow', inlineSize: '320px', blockSize: '256px' },
  { name: 'Medium', inlineSize: '560px', blockSize: '320px' },
  { name: 'Wide', inlineSize: '960px', blockSize: '400px' },
  { name: '320 × 256 (400% zoom)', inlineSize: '320px', blockSize: '256px' },
];

export default {
  name: 'DtTabsOverflowPlayground',
  components: { DtTabGroup, DtTab, DtTabPanel, DtTabOverflow, DtStack, DtButton, DtIcon, DtBadge },
  inheritAttrs: false,

  data () {
    return {
      presets: PRESETS,
      activePreset: 'Medium',
      size: { inlineSize: '560px', blockSize: '320px' },
      selected: '',
      readout: { mode: '', selected: '', visible: '', hidden: '', pinned: '' },
    };
  },

  computed: {
    tabOptions () {
      const { tabCount, labelLength, disabledTabs, linkTabs, icons, counts } = this.$attrs;
      return { count: Number(tabCount), labelLength, disabledTabs, linkTabs, icons, counts };
    },

    tabs () {
      return buildTabs(this.tabOptions);
    },

    // A new tab set or mode starts fresh, the way a page would load it.
    groupKey () {
      return JSON.stringify([this.tabOptions, this.$attrs.overflow, this.$attrs.orientation]);
    },

    readoutRows () {
      return [
        { term: 'Mode', value: this.readout.mode },
        { term: 'Selected', value: this.readout.selected },
        { term: 'Fully visible', value: this.readout.visible },
        { term: 'Hidden or cut', value: this.readout.hidden },
        { term: 'Pinned', value: this.readout.pinned },
      ];
    },

    containerStyle () {
      return {
        ...this.size,
        resize: 'both',
        overflow: 'hidden',
        boxSizing: 'border-box',
      };
    },
  },

  watch: {
    tabs: {
      immediate: true,
      handler () {
        this.selected = selectedPanelId(this.tabs, this.$attrs.selectedPosition);
      },
    },

    '$attrs.selectedPosition' () {
      this.selected = selectedPanelId(this.tabs, this.$attrs.selectedPosition);
    },

    selected () {
      this.$nextTick(this.updateReadout);
    },
  },

  mounted () {
    this.resizeObserver = new ResizeObserver(() => this.updateReadout());
    this.resizeObserver.observe(this.$refs.container);
    this.$refs.container.addEventListener('scroll', this.updateReadout, { capture: true, passive: true });
    this.updateReadout();
  },

  updated () {
    this.updateReadout();
  },

  beforeUnmount () {
    this.resizeObserver?.disconnect();
    this.$refs.container?.removeEventListener('scroll', this.updateReadout, { capture: true });
  },

  methods: {
    applyPreset (preset) {
      this.activePreset = preset.name;
      this.size = { inlineSize: preset.inlineSize, blockSize: preset.blockSize };
    },

    // The unread total of the hidden tabs, from the story's own tab data.
    unread (hiddenTabs) {
      const ids = new Set(hiddenTabs.map(tab => tab.id));
      return this.tabs.filter(tab => ids.has(tab.id)).reduce((sum, tab) => sum + Number(tab.count || 0), 0);
    },

    unreadName (count, hiddenTabs) {
      const unread = this.unread(hiddenTabs);
      return unread ? `More, ${count} hidden tabs, ${unread} unread` : undefined;
    },

    onChange (event) {
      this.selected = event.selected;
      this.$attrs.onChange?.(event);
    },

    updateReadout () {
      const container = this.$refs.container;
      if (!container) return;
      const tablist = container.querySelector('[role="tablist"]');
      const tabEls = tablist ? [...tablist.querySelectorAll('[role="tab"]')] : [];
      const box = (tablist?.closest('[data-qa="dt-tab-group-scroll-viewport"]') || container).getBoundingClientRect();
      const fullyVisible = tabEls.filter(el => {
        const r = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        return style.visibility !== 'hidden' && r.width > 0 &&
          r.left >= box.left - 1 && r.right <= box.right + 1 && r.top >= box.top - 1 && r.bottom <= box.bottom + 1;
      });
      const order = this.tabs.map(tab => tab.id);
      const visibleIds = fullyVisible.map(el => el.id.replace('dt-tab-', ''));
      const selectedTab = this.tabs.find(tab => tab.panelId === this.selected);
      // Pinned: the selected tab is visible, but a tab written before it isn't (only `menu` pins).
      const selectedIndex = selectedTab ? order.indexOf(selectedTab.id) : -1;
      const pinned = selectedTab && visibleIds.includes(selectedTab.id) &&
        order.slice(0, selectedIndex).some(id => !visibleIds.includes(id));
      const readout = {
        mode: this.$attrs.overflow === 'unset' ? 'unset (wrap)' : this.$attrs.overflow,
        selected: selectedTab?.label ?? 'none',
        visible: `${visibleIds.length} of ${this.tabs.length}`,
        hidden: String(this.tabs.length - visibleIds.length),
        pinned: this.$attrs.overflow === 'menu' && pinned ? selectedTab.label : 'none',
      };
      if (JSON.stringify(readout) !== JSON.stringify(this.readout)) this.readout = readout;
    },
  },
};
</script>

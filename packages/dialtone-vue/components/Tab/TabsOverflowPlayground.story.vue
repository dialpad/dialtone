<template>
  <dt-stack gap="400">
    <dt-stack
      direction="row"
      gap="200"
      align="center"
      wrap
    >
      <dt-text
        variant="body-sm"
        tone="tertiary"
      >
        Container
      </dt-text>
      <!-- Tracked by name, not size: Narrow and the 400% zoom preset share a size. -->
      <dt-segmented-control
        v-model="activePreset"
        size="100"
        aria-label="Container"
        @change="applyPreset"
      >
        <dt-segmented-control-item
          v-for="preset in presets"
          :key="preset.name"
          :value="preset.name"
        >
          {{ preset.name }}
        </dt-segmented-control-item>
      </dt-segmented-control>
      <dt-text
        variant="body-sm"
        tone="tertiary"
      >
        or drag the box's corner.
      </dt-text>
    </dt-stack>

    <!-- Its size is a style, not a DtBox prop: dragging the corner (resize) writes the box's inline size. -->
    <dt-box
      ref="container"
      border-width="100"
      border-color="default"
      border-radius="200"
      padding="200"
      overflow="hidden"
      :style="containerStyle"
      :dir="$attrs.rtl ? 'rtl' : undefined"
      data-qa="tabs-overflow-playground-container"
    >
      <dt-tab-group
        ref="group"
        :key="groupKey"
        aria-label="Workspace views"
        :overflow="$attrs.overflow === 'unset' ? undefined : $attrs.overflow"
        :orientation="$attrs.orientation"
        :size="$attrs.size"
        :spread="$attrs.spread"
        :show-overflow-arrows="$attrs.showOverflowArrows"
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
            trailing-class="d-pie-100"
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
          v-if="$attrs.trigger !== 'default'"
          #overflow="{ count, hiddenTabs }"
        >
          <dt-tabs-overflow-trigger
            :recipe="$attrs.trigger"
            :count="count"
            :hidden-tabs="hiddenTabs"
            :tabs="tabs"
            :selected="selected"
            group-label="Workspace views"
            :vertical="$attrs.orientation === 'vertical'"
            :rtl="Boolean($attrs.rtl)"
          />
        </template>
        <dt-tabs-story-panels :tabs="tabs" />
      </dt-tab-group>
    </dt-box>

    <dt-stack
      as="dl"
      gap="50"
      data-qa="tabs-overflow-playground-readout"
    >
      <dt-stack
        v-for="row in readoutRows"
        :key="row.term"
        direction="row"
        gap="100"
      >
        <dt>
          <dt-text
            variant="body-sm"
            tone="tertiary"
          >
            {{ row.term }}
          </dt-text>
        </dt>
        <dd>
          <dt-text
            variant="body-sm"
          >
            {{ row.value }}
          </dt-text>
        </dd>
      </dt-stack>
    </dt-stack>
  </dt-stack>
</template>

<script>
import { DtTabGroup, DtTab } from './';
import { DtBox } from '../Box';
import { DtStack } from '../Stack';
import { DtText } from '../Text';
import { DtSegmentedControl, DtSegmentedControlItem } from '../SegmentedControl';
import { DtIcon } from '../Icon';
import { DtBadge } from '../Badge';
import DtTabsOverflowTrigger from './TabsOverflowTrigger.story.vue';
import DtTabsStoryPanels from './TabsStoryPanels.story.vue';
import { buildTabs, selectedPanelId } from './TabsOverflowStoryConstants';

// The readout is story code: it reads the rendered DOM, so it shows what a person sees, not the group's internals.
// Layout steps: 320 × 256, 576 × 320 and 960 × 384.
const PRESETS = [
  { name: 'Narrow', inlineSize: 'var(--dt-layout-500)', blockSize: 'var(--dt-layout-400)' },
  { name: 'Medium', inlineSize: 'var(--dt-layout-900)', blockSize: 'var(--dt-layout-500)' },
  { name: 'Wide', inlineSize: 'var(--dt-layout-1500)', blockSize: 'var(--dt-layout-600)' },
  { name: '320 × 256 (400% zoom)', inlineSize: 'var(--dt-layout-500)', blockSize: 'var(--dt-layout-400)' },
];

export default {
  name: 'DtTabsOverflowPlayground',
  components: {
    DtTabGroup,
    DtTab,
    DtBox,
    DtStack,
    DtText,
    DtSegmentedControl,
    DtSegmentedControlItem,
    DtIcon,
    DtBadge,
    DtTabsOverflowTrigger,
    DtTabsStoryPanels,
  },

  inheritAttrs: false,

  data () {
    return {
      presets: PRESETS,
      activePreset: 'Medium',
      size: { inlineSize: PRESETS[1].inlineSize, blockSize: PRESETS[1].blockSize },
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
    const container = this.$refs.container.$el;
    this.resizeObserver = new ResizeObserver(() => this.updateReadout());
    this.resizeObserver.observe(container);
    // The group lays out in its own observer, which runs after this one once the group remounts (its key changes),
    // and a mode change doesn't resize the container: read again when the layout changes the tabs' classes or styles.
    this.mutationObserver = new MutationObserver(() => this.updateReadout());
    this.mutationObserver.observe(container, { subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
    container.addEventListener('scroll', this.updateReadout, { capture: true, passive: true });
    this.updateReadout();
  },

  updated () {
    this.updateReadout();
  },

  beforeUnmount () {
    this.resizeObserver.disconnect();
    this.mutationObserver.disconnect();
    this.$refs.container.$el.removeEventListener('scroll', this.updateReadout, { capture: true });
  },

  methods: {
    applyPreset (name) {
      const preset = PRESETS.find(p => p.name === name);
      this.size = { inlineSize: preset.inlineSize, blockSize: preset.blockSize };
    },

    onChange (event) {
      this.selected = event.selected;
      this.$attrs.onChange?.(event);
    },

    updateReadout () {
      const container = this.$refs.container?.$el;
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

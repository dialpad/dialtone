import { nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import { DtPopover } from '@/components/Popover';
import { DtTooltip } from '@/components/Tooltip';
import { DtSplitButton } from '@/components/SplitButton';
import { DtTooltipDirective } from '@/directives/tooltip_directive';
import { DtDropdown } from '@/components/Dropdown';
import { DtHovercard } from '@/components/Hovercard';
import { DtComboboxWithPopover } from '@/components/ComboboxWithPopover';
import { DtComboboxMultiSelect } from '@/components/ComboboxMultiSelect';
import { DtFocustrapDirective } from '@/directives/focustrap_directive';
import { flushPromises } from '@/common/utils';
import { popoverLevelAt } from './popover_layer_key';

let mounted = [];

// Appends to body and returns the element, removed after each test.
const addToBody = (html) => {
  const host = document.createElement('div');
  host.innerHTML = html;
  document.body.appendChild(host);
  mounted.push({ unmount: () => host.remove() });
  return host.firstElementChild;
};

const mountTemplate = (template, data = {}, attachTo = document.body) => {
  const wrapper = mount({
    components: { DtPopover, DtTooltip, DtSplitButton },
    data: () => ({ ...data }),
    template,
  }, {
    global: { plugins: [DtFocustrapDirective, DtTooltipDirective], stubs: { transition: true } },
    attachTo,
  });
  mounted.unshift(wrapper);
  return wrapper;
};

const SINGLE = `
  <dt-popover id="solo" :open="open" :modal="modal" :z-index="zIndex">
    <template #anchor><button>Open</button></template>
    <template #content>Content</template>
  </dt-popover>`;

const NESTED = `
  <dt-popover id="parent" :open="open" :modal="false" :z-index="zIndex">
    <template #anchor><button>Parent</button></template>
    <template #content>
      <dt-popover id="child" :open="childOpen" :modal="childModal">
        <template #anchor><button data-qa="child-anchor">Child</button></template>
        <template #content>
          <dt-popover id="grandchild" :open="grandchildOpen" :modal="grandchildModal">
            <template #anchor><button>Grandchild</button></template>
            <template #content>Deep</template>
          </dt-popover>
        </template>
      </dt-popover>
    </template>
  </dt-popover>`;

// A raised popover under a modal child's overlay.
const UNDER_OVERLAY = 'min(calc(var(--zi-modal) - 1), var(--zi-notification))';

const nestedData = (data) => ({
  open: false,
  zIndex: undefined,
  childOpen: false,
  childModal: false,
  grandchildOpen: false,
  grandchildModal: false,
  ...data,
});

const popoverWrapper = id => document.getElementById(id)?.closest('.tippy-box');
const level = id => popoverWrapper(id).style.zIndex;
const isLowered = id => popoverWrapper(id).classList.contains('d-zi-popover');

const popover = (wrapper, id) => wrapper.findAllComponents(DtPopover).find(p => p.props('id') === id);

// Runs what the content's enter transition would: initial focus, then the modal lock.
const enter = async (wrapper, id) => {
  popover(wrapper, id).findComponent({ ref: 'content' }).vm.$emit('after-enter');
  await flushPromises();
};

const set = async (wrapper, data) => {
  Object.assign(wrapper.vm.$data, data);
  await nextTick();
  await flushPromises();
};

// The automatic level in each situation the component tells apart.
const SITUATIONS = [
  { name: 'non-modal', modal: false, automatic: '300' },
  { name: 'modal', modal: true, automatic: '650' },
  {
    name: 'non-modal with a modal open elsewhere',
    modal: false,
    automatic: '650',
    arrange: () => addToBody('<div class="d-modal" aria-hidden="false"></div>'),
  },
  {
    name: 'non-modal anchored in a drawer',
    modal: false,
    automatic: '650',
    host: () => addToBody('<div class="d-zi-drawer"><div></div></div>').firstElementChild,
  },
];

const mountSituation = ({ modal, arrange, host }, data = {}) => {
  arrange?.();
  return mountTemplate(SINGLE, { open: true, modal, zIndex: undefined, ...data }, host?.());
};

describe('DtPopover zIndex', () => {
  beforeAll(() => {
    global.requestAnimationFrame = vi.fn();
    global.cancelAnimationFrame = vi.fn();
  });

  afterEach(() => {
    mounted.forEach(item => item.unmount());
    mounted = [];
    vi.restoreAllMocks();
  });

  afterAll(() => {
    global.requestAnimationFrame = undefined;
    global.cancelAnimationFrame = undefined;
  });

  describe.each(SITUATIONS)('$name', (situation) => {
    it('keeps the automatic level when unset', async () => {
      mountSituation(situation);
      await flushPromises();
      expect(level('solo')).toBe(situation.automatic);
    });

    it('uses the token level when set, on first open', async () => {
      mountSituation(situation, { zIndex: 'notification' });
      await flushPromises();
      expect(level('solo')).toBe('var(--zi-notification)');
    });

    it('follows a change while open, and returns to the automatic level when unset', async () => {
      const wrapper = mountSituation(situation);
      await flushPromises();
      await set(wrapper, { zIndex: 'drawer' });
      expect(level('solo')).toBe('var(--zi-drawer)');
      await set(wrapper, { zIndex: undefined });
      expect(level('solo')).toBe(situation.automatic);
    });
  });

  it('keeps the set level when modal is toggled and when reopened', async () => {
    const wrapper = mountTemplate(SINGLE, { open: true, modal: false, zIndex: 'base' });
    await flushPromises();
    await set(wrapper, { modal: true });
    expect(level('solo')).toBe('var(--zi-base)');
    await set(wrapper, { open: false });
    await set(wrapper, { open: true });
    expect(level('solo')).toBe('var(--zi-base)');
  });

  it('warns on an invalid value and uses the automatic level', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const wrapper = mountTemplate(SINGLE, { open: true, modal: false, zIndex: 'drawer' });
    await flushPromises();
    await set(wrapper, { zIndex: 'highest' });
    expect(level('solo')).toBe('300');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('Invalid prop value: "highest"'));
  });

  describe.each([
    ['DtDropdown', DtDropdown, { open: true }],
    ['DtHovercard', DtHovercard, { open: true }],
    ['DtComboboxWithPopover', DtComboboxWithPopover, { label: 'Pick', showList: true }],
    // Passes its attributes to DtComboboxWithPopover, so it has no prop of its own.
    ['DtComboboxMultiSelect', DtComboboxMultiSelect, { label: 'Pick', showList: true, selectedItems: [] }, false],
  ])('%s', (name, component, props, declaresProp = true) => {
    it.each(['zIndex', 'z-index'])('passes %s to its popover', async (attribute) => {
      const wrapper = mount(component, {
        props,
        attrs: { [attribute]: 'notification' },
        slots: ['DtDropdown', 'DtHovercard'].includes(name) ? { anchor: '<button>Open</button>' } : {},
        global: { plugins: [DtFocustrapDirective], stubs: { transition: true } },
        attachTo: document.body,
      });
      mounted.unshift(wrapper);
      await flushPromises();
      expect(wrapper.findComponent(DtPopover).vm.tip.popper.style.zIndex).toBe('var(--zi-notification)');
    });

    if (declaresProp) {
      // A prop it doesn't declare would be missing from its API docs and Combinator controls.
      it('declares the prop', () => {
        expect(component.props).toHaveProperty('zIndex');
      });
    }
  });

  describe('nested popovers', () => {
    it('leaves a child at its automatic level when no ancestor sets zIndex', async () => {
      const wrapper = mountTemplate(NESTED, nestedData({ open: true }));
      await set(wrapper, { childOpen: true });
      expect([level('parent'), level('child')]).toEqual(['300', '300']);
    });

    it('raises a child and a grandchild above a raised parent', async () => {
      const wrapper = mountTemplate(NESTED, nestedData({ open: true, zIndex: 'notification' }));
      await set(wrapper, { childOpen: true });
      await set(wrapper, { grandchildOpen: true });
      expect(level('child')).toBe('max(300, calc(var(--zi-notification) + 1))');
      expect(level('grandchild'))
        .toBe('max(300, calc(max(300, calc(var(--zi-notification) + 1)) + 1))');
    });

    it('raises a child that is already open when its parent mounts', async () => {
      mountTemplate(NESTED, nestedData({ open: true, childOpen: true, zIndex: 'drawer' }));
      await flushPromises();
      expect(level('child')).toBe('max(300, calc(var(--zi-drawer) + 1))');
    });

    it('updates an open child when the parent level changes and when it is unset', async () => {
      const wrapper = mountTemplate(NESTED, nestedData({ open: true }));
      await set(wrapper, { childOpen: true });
      await set(wrapper, { zIndex: 'drawer' });
      expect(level('child')).toBe('max(300, calc(var(--zi-drawer) + 1))');
      await set(wrapper, { zIndex: undefined });
      expect(level('child')).toBe('300');
    });

    it('does not raise a popover that sits in the parent\'s anchor slot', async () => {
      const wrapper = mountTemplate(`
        <dt-popover id="parent" :open="true" :modal="false" z-index="drawer">
          <template #anchor>
            <div>
              <dt-popover id="beside" :open="open" :modal="false">
                <template #anchor><button>Beside</button></template>
                <template #content>Beside</template>
              </dt-popover>
            </div>
          </template>
          <template #content>Parent</template>
        </dt-popover>`, { open: false });
      await set(wrapper, { open: true });
      expect(level('beside')).toBe('300');
    });

    it('lowers a raised parent under a modal child and restores it on close', async () => {
      const wrapper = mountTemplate(NESTED, nestedData({ open: true, zIndex: 'notification', childModal: true }));
      await set(wrapper, { childOpen: true });
      await enter(wrapper, 'child');
      // The d-zi-popover class is !important, so it would override the inline level.
      expect(isLowered('parent')).toBe(false);
      expect(level('parent')).toBe(UNDER_OVERLAY);
      await set(wrapper, { childOpen: false });
      await enter(wrapper, 'child');
      popover(wrapper, 'child').findComponent({ ref: 'content' }).vm.$emit('after-leave');
      await flushPromises();
      expect(level('parent')).toBe('var(--zi-notification)');
    });

    it('lowers a raised parent before the modal child\'s enter transition ends', async () => {
      const wrapper = mountTemplate(NESTED, nestedData({ open: true, zIndex: 'notification', childModal: true }));
      await set(wrapper, { childOpen: true });
      expect(level('parent')).toBe(UNDER_OVERLAY);
    });

    it('lowers a raised parent for a modal child that is open when they mount', async () => {
      mountTemplate(NESTED, nestedData({ open: true, childOpen: true, zIndex: 'notification', childModal: true }));
      await flushPromises();
      expect(level('parent')).toBe(UNDER_OVERLAY);
    });

    it('keeps an unraised parent\'s handling under a modal child', async () => {
      const wrapper = mountTemplate(NESTED, nestedData({ open: true, childModal: true }));
      await set(wrapper, { childOpen: true });
      await enter(wrapper, 'child');
      expect([level('parent'), isLowered('parent')]).toEqual(['300', true]);
    });

    it('keeps a parent under the overlay when unset below a modal child, then restores it', async () => {
      const wrapper = mountTemplate(NESTED, nestedData({ open: true, zIndex: 'notification', childModal: true }));
      await set(wrapper, { childOpen: true });
      await enter(wrapper, 'child');
      await set(wrapper, { zIndex: undefined });
      expect(level('parent')).toBe('min(calc(var(--zi-modal) - 1), 650)');
      await set(wrapper, { childOpen: false });
      await enter(wrapper, 'child');
      popover(wrapper, 'child').findComponent({ ref: 'content' }).vm.$emit('after-leave');
      await flushPromises();
      expect(level('parent')).toBe('300');
    });

    it('lowers a parent for a modal child declared outside it but anchored inside', async () => {
      const wrapper = mountTemplate(`
        <div>
          <dt-popover id="parent" :open="true" :modal="false" z-index="notification">
            <template #anchor><button>Parent</button></template>
            <template #content><button data-qa="inside">Inside</button></template>
          </dt-popover>
          <dt-popover id="child" :open="childOpen" :external-anchor-element="anchorEl">
            <template #content>Child</template>
          </dt-popover>
        </div>`, { anchorEl: null, childOpen: false });
      await flushPromises();
      await set(wrapper, { anchorEl: document.querySelector('[data-qa="inside"]') });
      await set(wrapper, { childOpen: true });
      await enter(wrapper, 'child');
      expect(isLowered('parent')).toBe(true);
    });

    it('puts an open sibling under the modal child\'s overlay, and leaves the child above', async () => {
      const wrapper = mountTemplate(`
        <dt-popover id="parent" :open="true" :modal="false" z-index="notification">
          <template #anchor><button>Parent</button></template>
          <template #content>
            <dt-popover id="sibling" :open="true" :modal="false">
              <template #anchor><button>Sibling</button></template>
              <template #content>Sibling</template>
            </dt-popover>
            <dt-popover id="child" :open="childOpen">
              <template #anchor><button>Child</button></template>
              <template #content>Child</template>
            </dt-popover>
          </template>
        </dt-popover>`, { childOpen: false });
      await set(wrapper, { childOpen: true });
      expect(level('sibling'))
        .toBe('max(300, calc(min(calc(var(--zi-modal) - 2), var(--zi-notification)) + 1))');
      expect(level('child')).toBe('max(650, calc(var(--zi-notification) + 1))');
      await set(wrapper, { childOpen: false });
      popover(wrapper, 'child').findComponent({ ref: 'content' }).vm.$emit('after-leave');
      await flushPromises();
      expect(level('sibling')).toBe('max(300, calc(var(--zi-notification) + 1))');
    });

    it('keeps a modal grandchild above the level its lowered ancestors had', async () => {
      const wrapper = mountTemplate(NESTED, nestedData({ open: true, zIndex: 'notification', grandchildModal: true }));
      await set(wrapper, { childOpen: true });
      await set(wrapper, { grandchildOpen: true });
      expect(level('grandchild'))
        .toBe('max(650, calc(max(300, calc(var(--zi-notification) + 1)) + 1))');
    });

    it('hands children the level its own wrapper has when its anchor is in a drawer', async () => {
      const wrapper = mountTemplate(`
        <dt-popover id="parent" :open="true" :modal="false" z-index="drawer">
          <template #anchor><button>Parent</button></template>
          <template #content>
            <div class="d-zi-drawer">
              <dt-popover id="child" :open="childOpen" :modal="false">
                <template #anchor><button>Child</button></template>
                <template #content>
                  <dt-popover id="grandchild" :open="grandchildOpen" :modal="false">
                    <template #anchor><button>Grandchild</button></template>
                    <template #content>Deep</template>
                  </dt-popover>
                </template>
              </dt-popover>
            </div>
          </template>
        </dt-popover>`, { childOpen: false, grandchildOpen: false });
      await set(wrapper, { childOpen: true });
      await set(wrapper, { grandchildOpen: true });
      expect(level('child')).toBe('max(650, calc(var(--zi-drawer) + 1))');
      expect(level('grandchild'))
        .toBe('max(300, calc(max(650, calc(var(--zi-drawer) + 1)) + 1))');
    });

    it('lowers a raised grandparent under a modal grandchild until it stops being modal', async () => {
      const wrapper = mountTemplate(NESTED, nestedData({ open: true, zIndex: 'notification', grandchildModal: true }));
      await set(wrapper, { childOpen: true });
      await set(wrapper, { grandchildOpen: true });
      await enter(wrapper, 'grandchild');
      expect(level('parent')).toBe(UNDER_OVERLAY);
      await set(wrapper, { grandchildModal: false });
      expect(level('parent')).toBe('var(--zi-notification)');
    });

    it('restores a raised parent when its modal child unmounts', async () => {
      const wrapper = mountTemplate(`
        <dt-popover id="parent" :open="true" :modal="false" z-index="notification">
          <template #anchor><button>Parent</button></template>
          <template #content>
            <dt-popover v-if="hasChild" id="child" :open="true">
              <template #anchor><button>Child</button></template>
              <template #content>Child</template>
            </dt-popover>
          </template>
        </dt-popover>`, { hasChild: true });
      await flushPromises();
      expect(level('parent')).toBe(UNDER_OVERLAY);
      await set(wrapper, { hasChild: false });
      expect(level('parent')).toBe('var(--zi-notification)');
    });

    it('keeps a raised parent lowered when its wrapper is rebuilt under an open modal child', async () => {
      const wrapper = mountTemplate(`
        <dt-popover id="parent" :open="true" :modal="false" z-index="notification" :external-anchor-element="anchorEl">
          <template #anchor><button>Parent</button></template>
          <template #content>
            <dt-popover id="child" :open="childOpen">
              <template #anchor><button>Child</button></template>
              <template #content>Child</template>
            </dt-popover>
          </template>
        </dt-popover>`, { anchorEl: null, childOpen: false });
      await set(wrapper, { childOpen: true });
      await enter(wrapper, 'child');
      await set(wrapper, { anchorEl: addToBody('<button>Elsewhere</button>') });
      expect(level('parent')).toBe(UNDER_OVERLAY);
    });

    it('does not touch a closing child when the parent level changes', async () => {
      const wrapper = mountTemplate(NESTED, nestedData({ open: true, zIndex: 'drawer' }));
      await set(wrapper, { childOpen: true });
      const childTip = popover(wrapper, 'child').vm.tip;
      const setProps = vi.spyOn(childTip, 'setProps');
      await set(wrapper, { childOpen: false, zIndex: 'notification' });
      expect(setProps).not.toHaveBeenCalled();
    });
  });

  describe('tooltips inside a popover', () => {
    const TIP = '<dt-tooltip id="tip" :open="true" message="Help"><template #anchor><button>?</button></template></dt-tooltip>';
    const WITH_TIP = `
      <dt-popover id="solo" :open="true" :modal="modal" :z-index="zIndex">
        <template #anchor><button>Open</button></template>
        <template #content>${TIP}</template>
      </dt-popover>`;

    const tooltipLevel = wrapper => wrapper.findComponent(DtTooltip).vm.tip.popper.style.zIndex;

    const mountWithTip = async (data, template = WITH_TIP) => {
      const wrapper = mountTemplate(template, { modal: false, zIndex: undefined, ...data });
      await flushPromises();
      return wrapper;
    };

    it.each([
      [false, '400'],
      [true, '651'],
    ])('keeps its level in an unraised popover (modal: %s)', async (modal, expected) => {
      const wrapper = await mountWithTip({ modal });
      expect(tooltipLevel(wrapper)).toBe(expected);
    });

    it.each([
      [false, '400'],
      [true, '651'],
    ])('opens above a raised popover, never below its own level (modal: %s)', async (modal, today) => {
      const wrapper = await mountWithTip({ modal, zIndex: 'base' });
      expect(tooltipLevel(wrapper)).toBe(`max(${today}, calc(var(--zi-base) + 1))`);
    });

    it('follows the popover level while visible, and back to unset', async () => {
      const wrapper = await mountWithTip();
      await set(wrapper, { zIndex: 'drawer' });
      expect(tooltipLevel(wrapper)).toBe('max(400, calc(var(--zi-drawer) + 1))');
      await set(wrapper, { zIndex: 'notification' });
      expect(tooltipLevel(wrapper)).toBe('max(400, calc(var(--zi-notification) + 1))');
      await set(wrapper, { zIndex: undefined });
      expect(tooltipLevel(wrapper)).toBe('400');
    });

    it('clears a popover that inherits its level', async () => {
      const wrapper = await mountWithTip({}, `
        <dt-popover id="parent" :open="true" :modal="false" z-index="drawer">
          <template #anchor><button>Parent</button></template>
          <template #content>${WITH_TIP.replace(':z-index="zIndex"', '')}</template>
        </dt-popover>`);
      expect(tooltipLevel(wrapper))
        .toBe('max(400, calc(max(300, calc(var(--zi-drawer) + 1)) + 1))');
    });

    it('keeps its level on a raised popover\'s own anchor', async () => {
      const wrapper = await mountWithTip({}, `
        <dt-popover id="solo" :open="true" :modal="false" z-index="drawer">
          <template #anchor><div>${TIP}</div></template>
          <template #content>Content</template>
        </dt-popover>`);
      expect(tooltipLevel(wrapper)).toBe('400');
    });

    it('follows a raised popover that a modal child lowers', async () => {
      const wrapper = await mountWithTip({ childOpen: false }, `
        <dt-popover id="parent" :open="true" :modal="false" z-index="notification">
          <template #anchor><button>Parent</button></template>
          <template #content>
            ${TIP}
            <dt-popover id="child" :open="childOpen">
              <template #anchor><button>Child</button></template>
              <template #content>Child</template>
            </dt-popover>
          </template>
        </dt-popover>`);
      await set(wrapper, { childOpen: true });
      await enter(wrapper, 'child');
      expect(tooltipLevel(wrapper)).toContain(`calc(${UNDER_OVERLAY} + 1)`);
    });

    // The directive renders its tooltips in an app of its own, outside the popover's component tree.
    describe('v-dt-tooltip and built-in tooltips', () => {
      const directive = '<button data-qa="hint" v-dt-tooltip="\'Help\'">?</button>';
      const inside = (content, zIndex) => `
        <dt-popover id="solo" :open="true" :modal="false" :z-index="${zIndex}">
          <template #anchor><button>Open</button></template>
          <template #content>${content}</template>
        </dt-popover>`;

      const hover = async (selector) => {
        // The directive's app renders after the anchor's mount, then binds its listeners.
        await nextTick();
        await flushPromises();
        const anchor = document.querySelector(selector);
        anchor.dispatchEvent(new MouseEvent('mouseenter'));
        await flushPromises();
        return anchor;
      };
      const levelOf = anchor => anchor._tippy.popper.style.zIndex;

      it('opens above a raised popover and follows its level while visible', async () => {
        const wrapper = await mountWithTip({ zIndex: 'drawer' }, inside(directive, 'zIndex'));
        const anchor = await hover('[data-qa="hint"]');
        expect(levelOf(anchor)).toBe('max(400, calc(var(--zi-drawer) + 1))');
        await set(wrapper, { zIndex: 'notification' });
        expect(levelOf(anchor)).toBe('max(400, calc(var(--zi-notification) + 1))');
      });

      it('keeps its level in an unraised popover', async () => {
        await mountWithTip({}, inside(directive, 'zIndex'));
        expect(levelOf(await hover('[data-qa="hint"]'))).toBe('400');
      });

      it('covers a built-in tooltip', async () => {
        await mountWithTip({}, inside(
          '<dt-split-button start-tooltip-text="Start help" end-tooltip-text="More">Save</dt-split-button>',
          '\'drawer\'',
        ));
        const anchor = await hover('[data-qa="dt-split-button-start"]');
        expect(levelOf(anchor)).toBe('max(400, calc(var(--zi-drawer) + 1))');
      });

      it('covers a tooltip declared elsewhere, and follows its anchor into the popover', async () => {
        const outside = addToBody('<button>Outside</button>');
        const wrapper = await mountWithTip({ anchorEl: outside }, `
          <div>
            ${inside('<button data-qa="hint">?</button>', '\'drawer\'')}
            <dt-tooltip :open="true" message="Help" :external-anchor-element="anchorEl" />
          </div>`);
        expect(tooltipLevel(wrapper)).toBe('400');
        await set(wrapper, { anchorEl: document.querySelector('[data-qa="hint"]') });
        expect(tooltipLevel(wrapper)).toBe('max(400, calc(var(--zi-drawer) + 1))');
      });

      it('clears a raised popover around an unraised one appended into its content', async () => {
        await mountWithTip({}, inside(`
          <dt-popover id="inner" :open="true" :modal="false" append-to="parent">
            <template #anchor><button>Inner</button></template>
            <template #content>${directive}</template>
          </dt-popover>`, '\'drawer\''));
        expect(levelOf(await hover('[data-qa="hint"]')))
          .toBe('max(400, calc(max(300, calc(var(--zi-drawer) + 1)) + 1))');
      });

      it('leaves no level behind when the popover unmounts', async () => {
        const wrapper = await mountWithTip({}, inside(directive, '\'drawer\''));
        const contentEl = popover(wrapper, 'solo').vm.popoverContentEl;
        const button = document.querySelector('[data-qa="hint"]');
        expect(popoverLevelAt(button)).toBe('var(--zi-drawer)');
        wrapper.unmount();
        mounted = mounted.filter(item => item !== wrapper);
        contentEl.appendChild(button);
        expect(popoverLevelAt(button)).toBeNull();
      });
    });
  });
});

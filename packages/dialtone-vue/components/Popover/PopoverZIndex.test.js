import { nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import { DtPopover } from '@/components/Popover';
import { DtDropdown } from '@/components/Dropdown';
import { DtHovercard } from '@/components/Hovercard';
import { DtComboboxWithPopover } from '@/components/ComboboxWithPopover';
import { DtComboboxMultiSelect } from '@/components/ComboboxMultiSelect';
import { DtFocustrapDirective } from '@/directives/focustrap_directive';
import { flushPromises } from '@/common/utils';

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
    components: { DtPopover },
    data: () => ({ ...data }),
    template,
  }, {
    global: { plugins: [DtFocustrapDirective], stubs: { transition: true } },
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
      expect(isLowered('parent')).toBe(true);
      expect(level('parent')).toBe('min(var(--zi-popover), var(--zi-notification))');
      await set(wrapper, { childOpen: false });
      await enter(wrapper, 'child');
      popover(wrapper, 'child').findComponent({ ref: 'content' }).vm.$emit('after-leave');
      await flushPromises();
      expect(isLowered('parent')).toBe(false);
      expect(level('parent')).toBe('var(--zi-notification)');
    });

    it('lowers a raised grandparent under a modal grandchild until it unmounts', async () => {
      const wrapper = mountTemplate(NESTED, nestedData({ open: true, zIndex: 'notification', grandchildModal: true }));
      await set(wrapper, { childOpen: true });
      await set(wrapper, { grandchildOpen: true });
      await enter(wrapper, 'grandchild');
      expect(level('parent')).toBe('min(var(--zi-popover), var(--zi-notification))');
      await set(wrapper, { grandchildModal: false });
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
      expect(level('parent')).toBe('min(var(--zi-popover), var(--zi-notification))');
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
});

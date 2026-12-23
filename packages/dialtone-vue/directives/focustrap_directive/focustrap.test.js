import { h } from 'vue';
import { mount } from '@vue/test-utils';
import { DtFocustrapDirective } from './focustrap.js';
import { FOCUSTRAP_DEFAULTS, FOCUSTRAP_STATE_KEY } from './focustrap_constants.js';
import { flushPromises } from '@/common/utils';

// ── Helpers ─────────────────────────────────────────────────

const PLUGINS = [DtFocustrapDirective];

function mountDialog (config = true, options = {}, attachTo = document.body) {
  return mount({
    data () { return { config }; },
    template: `
      <div role="dialog" v-dt-focustrap="config" data-qa="trap" aria-label="Test dialog">
        <button data-qa="first">First</button>
        <input data-qa="second" />
        <a href="#" data-qa="third">Third</a>
      </div>
    `,
    ...options,
  }, {
    global: { plugins: PLUGINS },
    attachTo,
  });
}

function mountWithTemplate (config, template) {
  return mount({
    data () { return { config }; },
    template,
  }, {
    global: { plugins: PLUGINS },
    attachTo: document.body,
  });
}

// ── Tests ───────────────────────────────────────────────────

describe('DtFocustrapDirective', () => {
  let wrapper;

  afterEach(() => {
    wrapper?.unmount();
  });

  // ── Default rendering ──────────────────────────────────

  describe('Default rendering', () => {
    it('should mount without errors', async () => {
      wrapper = mountDialog();
      await flushPromises();

      expect(wrapper.find('[data-qa="trap"]').exists()).toBe(true);
    });

    it('should store state on the container element', async () => {
      wrapper = mountDialog();
      await flushPromises();

      const el = wrapper.find('[data-qa="trap"]').element;
      expect(el[FOCUSTRAP_STATE_KEY]).toBeDefined();
    });

    it('should activate the trap on mount', async () => {
      wrapper = mountDialog();
      await flushPromises();

      const el = wrapper.find('[data-qa="trap"]').element;
      expect(el[FOCUSTRAP_STATE_KEY].active).toBe(true);
    });

    it('should register a keydown listener on the container', async () => {
      wrapper = mountDialog();
      await flushPromises();

      const el = wrapper.find('[data-qa="trap"]').element;
      expect(el[FOCUSTRAP_STATE_KEY].onKeydown).toBeTypeOf('function');
    });
  });

  // ── Tab wrapping ───────────────────────────────────────

  describe('Tab wrapping', () => {
    it('should wrap focus from last element to first on Tab', async () => {
      wrapper = mountDialog();
      await flushPromises();

      wrapper.find('[data-qa="third"]').element.focus();
      await wrapper.find('[data-qa="trap"]').trigger('keydown', { key: 'Tab' });

      expect(document.activeElement).toBe(wrapper.find('[data-qa="first"]').element);
    });

    it('should wrap focus from first element to last on Shift+Tab', async () => {
      wrapper = mountDialog();
      await flushPromises();

      wrapper.find('[data-qa="first"]').element.focus();
      await wrapper.find('[data-qa="trap"]').trigger('keydown', { key: 'Tab', shiftKey: true });

      expect(document.activeElement).toBe(wrapper.find('[data-qa="third"]').element);
    });

    it('should not interfere with Tab between middle elements', async () => {
      wrapper = mountDialog();
      await flushPromises();

      wrapper.find('[data-qa="second"]').element.focus();
      await wrapper.find('[data-qa="trap"]').trigger('keydown', { key: 'Tab' });

      expect(document.activeElement).toBe(wrapper.find('[data-qa="second"]').element);
    });
  });

  // ── Shadow root ────────────────────────────────────────

  describe('When the trap is inside a shadow root', () => {
    let host;
    let shadowRoot;

    beforeEach(async () => {
      host = document.createElement('div');
      document.body.appendChild(host);
      shadowRoot = host.attachShadow({ mode: 'open' });
      const target = document.createElement('div');
      shadowRoot.appendChild(target);
      wrapper = mountDialog(true, {}, target);
      await flushPromises();
    });

    afterEach(() => {
      host.remove();
    });

    it('should wrap focus from last element to first on Tab', async () => {
      wrapper.find('[data-qa="third"]').element.focus();
      await wrapper.find('[data-qa="trap"]').trigger('keydown', { key: 'Tab' });

      expect(shadowRoot.activeElement).toBe(wrapper.find('[data-qa="first"]').element);
    });

    it('should wrap focus from first element to last on Shift+Tab', async () => {
      wrapper.find('[data-qa="first"]').element.focus();
      await wrapper.find('[data-qa="trap"]').trigger('keydown', { key: 'Tab', shiftKey: true });

      expect(shadowRoot.activeElement).toBe(wrapper.find('[data-qa="third"]').element);
    });

    it('should restore focus to the previously focused element on deactivation', async () => {
      await wrapper.setData({ config: false });
      const trigger = document.createElement('button');
      shadowRoot.appendChild(trigger);
      trigger.focus();
      await wrapper.setData({ config: true });
      await flushPromises();
      expect(shadowRoot.activeElement).toBe(wrapper.find('[data-qa="first"]').element);

      await wrapper.setData({ config: false });

      expect(shadowRoot.activeElement).toBe(trigger);
    });
  });

  // ── Nested shadow root ─────────────────────────────────

  describe('When a web component inside the trap has its own shadow root', () => {
    let inner;

    const addComponent = (parent, shadowHtml, { light = '', attrs = {}, delegatesFocus = false } = {}) => {
      const component = document.createElement('div');
      component.innerHTML = light;
      Object.entries(attrs).forEach(([name, value]) => component.setAttribute(name, value));
      const shadowRoot = component.attachShadow({ mode: 'open', delegatesFocus });
      // jsdom has no delegatesFocus property.
      Object.defineProperty(shadowRoot, 'delegatesFocus', { value: delegatesFocus });
      shadowRoot.innerHTML = shadowHtml;
      parent.append(component);
      return component;
    };

    const mountWithComponent = async (shadowHtml, options = {}) => {
      wrapper = mountDialog(false);
      const trap = wrapper.find('[data-qa="trap"]').element;
      const component = addComponent(trap, shadowHtml, options);
      if (options.isFirst) trap.prepend(component);
      inner = component.shadowRoot;
      await wrapper.setData({ config: true });
      await flushPromises();
      return component;
    };

    const outside = name => wrapper.find(`[data-qa="${name}"]`).element;
    const inside = (name, root = inner) => root.querySelector(`[data-qa="${name}"]`);

    const pressTab = (element, options = {}) => {
      element.focus();
      const event = new KeyboardEvent('keydown', {
        key: 'Tab', bubbles: true, composed: true, cancelable: true, ...options,
      });
      element.dispatchEvent(event);
      return event;
    };

    // The trap leaves Tab to the browser, except at the edges.
    const expectNotWrapped = (event) => expect(event.defaultPrevented).toBe(false);

    it('should let Tab reach a control in the component after the last one outside it', async () => {
      await mountWithComponent('<button>Inner</button>');

      expectNotWrapped(pressTab(outside('third')));
      expect(document.activeElement).toBe(outside('third'));
    });

    it('should wrap from the last control in the component to the first on Tab', async () => {
      await mountWithComponent('<button>Inner</button><button data-qa="last">Last</button>');
      pressTab(inside('last'));

      expect(document.activeElement).toBe(outside('first'));
    });

    it('should wrap from the first control in the component to the last on Shift+Tab', async () => {
      await mountWithComponent('<button data-qa="inner">Inner</button>', { isFirst: true });
      pressTab(inside('inner'), { shiftKey: true });

      expect(document.activeElement).toBe(outside('third'));
    });

    it('should wrap from the first control outside to the last in the component on Shift+Tab', async () => {
      await mountWithComponent('<button data-qa="inner">Inner</button>');
      pressTab(outside('first'), { shiftKey: true });

      expect(inner.activeElement).toBe(inside('inner'));
    });

    it('should wrap from a control in a component nested in another', async () => {
      await mountWithComponent('<div data-qa="nest"></div>');
      const nested = addComponent(inside('nest'), '<button data-qa="nested">Nested</button>');
      pressTab(inside('nested', nested.shadowRoot));

      expect(document.activeElement).toBe(outside('first'));
    });

    describe('When the component has slots', () => {
      it('should follow the slot order', async () => {
        const component = await mountWithComponent(
          '<slot></slot><button data-qa="last">Last</button>', { light: '<button data-qa="slotted">Slotted</button>' });
        expectNotWrapped(pressTab(inside('slotted', component)));

        pressTab(inside('last'));
        expect(document.activeElement).toBe(outside('first'));
      });

      it('should wrap from a fallback control when nothing is assigned to the slot', async () => {
        await mountWithComponent('<slot><button data-qa="fallback">Fallback</button></slot>');
        expectNotWrapped(pressTab(outside('third')));

        pressTab(inside('fallback'));
        expect(document.activeElement).toBe(outside('first'));
      });

      it('should ignore fallback controls when text is assigned to the slot', async () => {
        await mountWithComponent('<slot><button>Fallback</button></slot>', { light: 'Text' });
        pressTab(outside('third'));

        expect(document.activeElement).toBe(outside('first'));
      });

      it('should ignore light controls that no slot shows', async () => {
        await mountWithComponent('<p>No slot</p>', { light: '<button>Unslotted</button>' });
        pressTab(outside('third'));

        expect(document.activeElement).toBe(outside('first'));
      });

      it('should wrap from a control passed through the slots of two components', async () => {
        const component = await mountWithComponent(
          '<div data-qa="nest"></div>', { light: '<button data-qa="slotted">Slotted</button>' });
        addComponent(inside('nest'), '<slot></slot>', { light: '<slot></slot>' });
        expectNotWrapped(pressTab(outside('third')));

        pressTab(inside('slotted', component));
        expect(document.activeElement).toBe(outside('first'));
      });
    });

    describe('When the browser skips the controls in the component', () => {
      it.each([
        ['the component has a negative tabindex', { attrs: { tabindex: '-1' } }],
        ['the component is not displayed', { attrs: { style: 'display: none' } }],
        ['the component is inert', { attrs: { inert: '' } }],
      ])('should wrap from the last control outside when %s', async (_, options) => {
        await mountWithComponent('<button>Inner</button>', options);
        pressTab(outside('third'));

        expect(document.activeElement).toBe(outside('first'));
      });

      it('should still reach controls in an ordinary element with a negative tabindex', async () => {
        await mountWithComponent('<div tabindex="-1"><button data-qa="inner">Inner</button></div>');
        expectNotWrapped(pressTab(outside('third')));

        pressTab(inside('inner'));
        expect(document.activeElement).toBe(outside('first'));
      });

      it.each([
        ['not displayed', '<div style="display: none"><button>Inner</button></div>'],
        ['inert', '<div inert><button>Inner</button></div>'],
        ['in a slot with a negative tabindex', '<slot tabindex="-1"><button>Inner</button></slot>'],
      ])('should wrap from the last control outside when the inner controls are %s', async (_, shadowHtml) => {
        await mountWithComponent(shadowHtml);
        pressTab(outside('third'));

        expect(document.activeElement).toBe(outside('first'));
      });
    });

    describe('When the component is the first stop', () => {
      it.each([
        ['has an href', { attrs: { href: '#' } }],
        ['delegates focus', { attrs: { tabindex: '0' }, delegatesFocus: true }],
      ])('should wrap from its first control on Shift+Tab when it %s', async (_, options) => {
        await mountWithComponent('<button data-qa="inner">Inner</button>', { ...options, isFirst: true });
        pressTab(inside('inner'), { shiftKey: true });

        expect(document.activeElement).toBe(outside('third'));
      });

      it('should wrap from the component itself when it can have focus', async () => {
        const component = await mountWithComponent(
          '<button data-qa="inner">Inner</button>', { attrs: { tabindex: '0' }, isFirst: true });
        expectNotWrapped(pressTab(inside('inner'), { shiftKey: true }));

        pressTab(component, { shiftKey: true });
        expect(document.activeElement).toBe(outside('third'));
      });
    });
  });

  it('should wrap focus inside a closed shadow root', async () => {
    const host = document.createElement('div');
    const root = host.attachShadow({ mode: 'closed' });
    const container = document.createElement('div');
    root.append(container);
    document.body.append(host);
    const shadowWrapper = mountDialog(true, {}, container);
    await flushPromises();
    shadowWrapper.find('[data-qa="third"]').element.focus();
    await shadowWrapper.find('[data-qa="trap"]').trigger('keydown', { key: 'Tab' });

    expect(root.activeElement).toBe(shadowWrapper.find('[data-qa="first"]').element);
    shadowWrapper.unmount();
    host.remove();
  });

  describe('When the trap is in a shadow root and shows slotted controls', () => {
    let host;
    let shadowWrapper;

    beforeEach(async () => {
      host = document.createElement('div');
      host.innerHTML = '<button data-qa="slotted">Slotted</button>';
      const container = document.createElement('div');
      host.attachShadow({ mode: 'open' }).append(container);
      document.body.append(host);
      shadowWrapper = mount({
        template: '<div v-dt-focustrap data-qa="trap"><button data-qa="first">First</button><slot-outlet /></div>',
      }, {
        global: { plugins: PLUGINS, components: { SlotOutlet: { render: () => h('slot') } } },
        attachTo: container,
      });
      await flushPromises();
    });

    afterEach(() => {
      shadowWrapper.unmount();
      host.remove();
    });

    const pressTab = (element, shiftKey = false) => {
      element.focus();
      const event = new KeyboardEvent('keydown', {
        key: 'Tab', bubbles: true, composed: true, cancelable: true, shiftKey,
      });
      element.dispatchEvent(event);
      return event;
    };
    const first = () => shadowWrapper.find('[data-qa="first"]').element;
    const slotted = () => host.querySelector('[data-qa="slotted"]');

    it('should let Tab reach the slotted control', () => {
      expect(pressTab(first()).defaultPrevented).toBe(false);
    });

    it('should wrap from the slotted control to the first on Tab', () => {
      pressTab(slotted());

      expect(host.shadowRoot.activeElement).toBe(first());
    });

    it('should wrap from the first control to the slotted one on Shift+Tab', () => {
      pressTab(first(), true);

      expect(document.activeElement).toBe(slotted());
    });
  });

  // ── Named iframe ───────────────────────────────────────

  describe('When the page has an iframe named "host"', () => {
    afterEach(() => {
      delete document.host;
    });

    it('should still wrap focus on Tab', async () => {
      // A browser exposes a named iframe as a document property that returns its window.
      Object.defineProperty(document, 'host', { value: window, configurable: true });
      wrapper = mountDialog();
      await flushPromises();
      wrapper.find('[data-qa="third"]').element.focus();
      await wrapper.find('[data-qa="trap"]').trigger('keydown', { key: 'Tab' });

      expect(document.activeElement).toBe(wrapper.find('[data-qa="first"]').element);
    });
  });

  // ── Iframe ─────────────────────────────────────────────

  describe('When the trap is inside an iframe', () => {
    let frame;

    beforeEach(async () => {
      frame = document.createElement('iframe');
      document.body.appendChild(frame);
      const target = frame.contentDocument.createElement('div');
      frame.contentDocument.body.appendChild(target);
      wrapper = mountDialog(false, {}, target);
    });

    afterEach(() => {
      frame.remove();
    });

    const toggleTrap = async () => {
      await wrapper.setData({ config: true });
      await flushPromises();
      expect(frame.contentDocument.activeElement).toBe(wrapper.find('[data-qa="first"]').element);
      await wrapper.setData({ config: false });
    };

    it('should restore focus to an element in the iframe', async () => {
      const trigger = frame.contentDocument.createElement('button');
      frame.contentDocument.body.appendChild(trigger);
      frame.focus();
      trigger.focus();
      await toggleTrap();

      expect(frame.contentDocument.activeElement).toBe(trigger);
    });

    it.each([
      ['no focused element', () => {}],
      ['its own focused element', () => wrapper.find('[data-qa="second"]').element.focus()],
    ])('should restore focus to an element in the parent page when the iframe has %s', async (_, prepareFrame) => {
      const trigger = document.createElement('button');
      document.body.appendChild(trigger);
      prepareFrame();
      trigger.focus();
      const onFocus = vi.fn();
      await wrapper.setData({ config: true });
      await flushPromises();
      frame.focus();
      trigger.addEventListener('focus', onFocus);
      await wrapper.setData({ config: false });

      expect(onFocus).toHaveBeenCalledOnce();
      expect(document.activeElement).toBe(trigger);
      trigger.remove();
    });
  });

  // ── Initial focus: auto ────────────────────────────────

  describe('Initial focus: auto', () => {
    it('should focus the first focusable element on activation', async () => {
      wrapper = mountDialog();
      await flushPromises();

      expect(document.activeElement).toBe(wrapper.find('[data-qa="first"]').element);
    });
  });

  // ── Initial focus: CSS selector ────────────────────────

  describe('Initial focus: CSS selector', () => {
    it('should focus the element matching the selector', async () => {
      wrapper = mountDialog({ active: true, initialFocus: '[data-qa="second"]' });
      await flushPromises();

      expect(document.activeElement).toBe(wrapper.find('[data-qa="second"]').element);
    });

    it('should fall back to container if selector matches nothing', async () => {
      wrapper = mountDialog({ active: true, initialFocus: '[data-qa="nonexistent"]' });
      await flushPromises();

      expect(document.activeElement).toBe(wrapper.find('[data-qa="trap"]').element);
    });
  });

  // ── Initial focus: false ───────────────────────────────

  describe('Initial focus: false', () => {
    it('should not move focus when initialFocus is false', async () => {
      const outsideBtn = document.createElement('button');
      outsideBtn.setAttribute('data-qa', 'outside');
      document.body.appendChild(outsideBtn);
      outsideBtn.focus();

      wrapper = mountDialog({ active: true, initialFocus: false });
      await flushPromises();

      expect(document.activeElement).toBe(outsideBtn);

      outsideBtn.remove();
    });
  });

  // ── Initial focus: radio button ────────────────────────

  describe('Initial focus: radio button', () => {
    it('should prefer checked radio over first unchecked radio', async () => {
      wrapper = mountWithTemplate({ active: true }, `
        <div role="dialog" v-dt-focustrap="config" data-qa="trap" aria-label="Radio dialog">
          <input type="radio" name="choice" value="a" data-qa="radio-a" />
          <input type="radio" name="choice" value="b" data-qa="radio-b" checked />
          <input type="radio" name="choice" value="c" data-qa="radio-c" />
        </div>
      `);
      await flushPromises();

      expect(document.activeElement).toBe(wrapper.find('[data-qa="radio-b"]').element);
    });

    it('should focus first radio when none is checked', async () => {
      wrapper = mountWithTemplate({ active: true }, `
        <div role="dialog" v-dt-focustrap="config" data-qa="trap" aria-label="Radio dialog">
          <input type="radio" name="choice" value="a" data-qa="radio-a" />
          <input type="radio" name="choice" value="b" data-qa="radio-b" />
        </div>
      `);
      await flushPromises();

      expect(document.activeElement).toBe(wrapper.find('[data-qa="radio-a"]').element);
    });
  });

  // ── Focus restoration ──────────────────────────────────

  describe('Focus restoration', () => {
    let outsideBtn;

    beforeEach(() => {
      outsideBtn = document.createElement('button');
      outsideBtn.setAttribute('data-qa', 'outside');
      document.body.appendChild(outsideBtn);
      outsideBtn.focus();
    });

    afterEach(() => {
      outsideBtn.remove();
    });

    it('should restore focus to previously focused element on deactivation', async () => {
      wrapper = mountWithTemplate(true, `
        <div>
          <div role="dialog" v-dt-focustrap="config" data-qa="trap" aria-label="Test dialog">
            <button data-qa="first">First</button>
          </div>
        </div>
      `);
      await flushPromises();

      await wrapper.setData({ config: false });
      await flushPromises();

      expect(document.activeElement).toBe(outsideBtn);
    });

    it('should not restore focus when restoreFocus is false', async () => {
      wrapper = mountWithTemplate({ active: true, restoreFocus: false }, `
        <div>
          <div role="dialog" v-dt-focustrap="config" data-qa="trap" aria-label="Test dialog">
            <button data-qa="first">First</button>
          </div>
        </div>
      `);
      await flushPromises();

      await wrapper.setData({ config: { active: false, restoreFocus: false } });
      await flushPromises();

      expect(document.activeElement).not.toBe(outsideBtn);
    });
  });

  // ── Reactive activation ────────────────────────────────

  describe('Reactive activation', () => {
    it('should set active state when binding changes from false to true', async () => {
      wrapper = mountDialog(false);
      await flushPromises();

      await wrapper.setData({ config: true });
      await flushPromises();

      const el = wrapper.find('[data-qa="trap"]').element;
      expect(el[FOCUSTRAP_STATE_KEY].active).toBe(true);
    });

    it('should focus first element when binding changes from false to true', async () => {
      wrapper = mountDialog(false);
      await flushPromises();

      await wrapper.setData({ config: true });
      await flushPromises();

      expect(document.activeElement).toBe(wrapper.find('[data-qa="first"]').element);
    });

    it('should activate with object binding change', async () => {
      wrapper = mountDialog({ active: false });
      await flushPromises();

      await wrapper.setData({ config: { active: true } });
      await flushPromises();

      expect(document.activeElement).toBe(wrapper.find('[data-qa="first"]').element);
    });
  });

  // ── Reactive deactivation ──────────────────────────────

  describe('Reactive deactivation', () => {
    it('should set active state to false when binding changes from true to false', async () => {
      wrapper = mountDialog(true);
      await flushPromises();

      await wrapper.setData({ config: false });
      await flushPromises();

      const el = wrapper.find('[data-qa="trap"]').element;
      expect(el[FOCUSTRAP_STATE_KEY].active).toBe(false);
    });

    it('should restore focus when binding changes from true to false', async () => {
      const outsideBtn = document.createElement('button');
      outsideBtn.setAttribute('data-qa', 'outside');
      document.body.appendChild(outsideBtn);
      outsideBtn.focus();

      wrapper = mountDialog(true);
      await flushPromises();

      await wrapper.setData({ config: false });
      await flushPromises();

      expect(document.activeElement).toBe(outsideBtn);

      outsideBtn.remove();
    });

    it('should remove keydown listener on deactivation', async () => {
      wrapper = mountDialog(true);
      await flushPromises();

      const el = wrapper.find('[data-qa="trap"]').element;
      expect(el[FOCUSTRAP_STATE_KEY].onKeydown).toBeTypeOf('function');

      await wrapper.setData({ config: false });
      await flushPromises();

      expect(el[FOCUSTRAP_STATE_KEY].onKeydown).toBeNull();
    });
  });

  // ── Boolean binding ────────────────────────────────────

  describe('Boolean binding', () => {
    it('should activate the trap when bound to true', async () => {
      wrapper = mountDialog(true);
      await flushPromises();

      const el = wrapper.find('[data-qa="trap"]').element;
      expect(el[FOCUSTRAP_STATE_KEY].active).toBe(true);
    });

    it('should focus first element when bound to true', async () => {
      wrapper = mountDialog(true);
      await flushPromises();

      expect(document.activeElement).toBe(wrapper.find('[data-qa="first"]').element);
    });

    it('should treat false as { active: false }', async () => {
      wrapper = mountDialog(false);
      await flushPromises();

      const el = wrapper.find('[data-qa="trap"]').element;
      expect(el[FOCUSTRAP_STATE_KEY].active).toBe(false);
    });
  });

  // ── Zero focusable elements ────────────────────────────

  describe('Zero focusable elements', () => {
    it('should prevent Tab without errors when no focusable elements exist', async () => {
      wrapper = mountWithTemplate(true, `
        <div role="dialog" v-dt-focustrap="config" data-qa="trap" aria-label="Empty dialog">
          <p>No focusable elements here</p>
        </div>
      `);
      await flushPromises();

      const trap = wrapper.find('[data-qa="trap"]');
      await trap.trigger('keydown', { key: 'Tab' });
    });

    it('should call preventDefault on Tab when no focusable elements exist', async () => {
      wrapper = mountWithTemplate(true, `
        <div role="dialog" v-dt-focustrap="config" data-qa="trap" aria-label="Empty dialog">
          <p>No focusable elements here</p>
        </div>
      `);
      await flushPromises();

      const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
      const spy = vi.spyOn(event, 'preventDefault');
      wrapper.find('[data-qa="trap"]').element.dispatchEvent(event);

      expect(spy).toHaveBeenCalled();
    });
  });

  // ── Dynamic content ────────────────────────────────────

  describe('Dynamic content', () => {
    const DYNAMIC_TEMPLATE = `
      <div role="dialog" v-dt-focustrap="config" data-qa="trap" aria-label="Dynamic dialog">
        <button data-qa="first">First</button>
        <button v-if="showMiddle" data-qa="middle">Middle</button>
        <button data-qa="last">Last</button>
      </div>
    `;

    it('should include newly added elements in Tab wrapping', async () => {
      wrapper = mount({
        data () { return { config: true, showMiddle: false }; },
        template: DYNAMIC_TEMPLATE,
      }, {
        global: { plugins: PLUGINS },
        attachTo: document.body,
      });
      await flushPromises();

      await wrapper.setData({ showMiddle: true });
      await flushPromises();

      wrapper.find('[data-qa="last"]').element.focus();
      await wrapper.find('[data-qa="trap"]').trigger('keydown', { key: 'Tab' });
      expect(document.activeElement).toBe(wrapper.find('[data-qa="first"]').element);
    });

    it('should handle removed focusable elements', async () => {
      wrapper = mount({
        data () { return { config: true, showMiddle: true }; },
        template: DYNAMIC_TEMPLATE,
      }, {
        global: { plugins: PLUGINS },
        attachTo: document.body,
      });
      await flushPromises();

      await wrapper.setData({ showMiddle: false });
      await flushPromises();

      wrapper.find('[data-qa="last"]').element.focus();
      await wrapper.find('[data-qa="trap"]').trigger('keydown', { key: 'Tab' });
      expect(document.activeElement).toBe(wrapper.find('[data-qa="first"]').element);

      wrapper.find('[data-qa="first"]').element.focus();
      await wrapper.find('[data-qa="trap"]').trigger('keydown', { key: 'Tab', shiftKey: true });
      expect(document.activeElement).toBe(wrapper.find('[data-qa="last"]').element);
    });
  });

  // ── Non-Tab keys ignored ───────────────────────────────

  describe('Non-Tab keys ignored', () => {
    it.each([
      'ArrowRight',
      'ArrowLeft',
      'ArrowDown',
      'ArrowUp',
      'Enter',
      'Escape',
      ' ',
    ])('should not interfere with %s key', async (key) => {
      wrapper = mountDialog();
      await flushPromises();

      wrapper.find('[data-qa="first"]').element.focus();
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
      const spy = vi.spyOn(event, 'preventDefault');
      wrapper.find('[data-qa="trap"]').element.dispatchEvent(event);

      expect(spy).not.toHaveBeenCalled();
    });
  });

  // ── Unmount cleanup ────────────────────────────────────

  describe('Unmount cleanup', () => {
    it('should remove keydown listener on unmount', async () => {
      wrapper = mountDialog();
      await flushPromises();

      const el = wrapper.find('[data-qa="trap"]').element;
      const spy = vi.spyOn(el, 'removeEventListener');

      wrapper.unmount();

      expect(spy).toHaveBeenCalledWith('keydown', expect.any(Function));

      wrapper = null;
    });

    it('should restore focus on unmount when trap was active', async () => {
      const outsideBtn = document.createElement('button');
      outsideBtn.setAttribute('data-qa', 'outside');
      document.body.appendChild(outsideBtn);
      outsideBtn.focus();

      wrapper = mountDialog(true);
      await flushPromises();

      wrapper.unmount();

      expect(document.activeElement).toBe(outsideBtn);

      outsideBtn.remove();
      wrapper = null;
    });

    it('should clear state key from element on unmount', async () => {
      wrapper = mountDialog();
      await flushPromises();

      const el = wrapper.find('[data-qa="trap"]').element;
      expect(el[FOCUSTRAP_STATE_KEY]).toBeDefined();

      wrapper.unmount();

      expect(el[FOCUSTRAP_STATE_KEY]).toBeUndefined();
      wrapper = null;
    });
  });

  // ── Fallback: container focused ────────────────────────

  describe('Fallback focus', () => {
    it('should remove synthetic tabindex on deactivation', async () => {
      wrapper = mountWithTemplate(true, `
        <div>
          <div role="alertdialog" v-dt-focustrap="config" data-qa="trap" aria-label="Alert">
            <p>Are you sure?</p>
          </div>
        </div>
      `);
      await flushPromises();

      const el = wrapper.find('[data-qa="trap"]').element;
      expect(el.getAttribute('tabindex')).toBe('-1');

      await wrapper.setData({ config: false });
      await flushPromises();

      expect(el.hasAttribute('tabindex')).toBe(false);
    });

    it('should add tabindex to container when no focusable children exist', async () => {
      wrapper = mountWithTemplate(true, `
        <div role="alertdialog" v-dt-focustrap="config" data-qa="trap" aria-label="Alert">
          <p>Are you sure?</p>
        </div>
      `);
      await flushPromises();

      const el = wrapper.find('[data-qa="trap"]').element;
      expect(el.getAttribute('tabindex')).toBe('-1');
    });

    it('should focus container when no focusable children exist', async () => {
      wrapper = mountWithTemplate(true, `
        <div role="alertdialog" v-dt-focustrap="config" data-qa="trap" aria-label="Alert">
          <p>Are you sure?</p>
        </div>
      `);
      await flushPromises();

      const el = wrapper.find('[data-qa="trap"]').element;
      expect(document.activeElement).toBe(el);
    });
  });

  // ── Constants ──────────────────────────────────────────

  describe('FOCUSTRAP_DEFAULTS', () => {
    it('should have expected default values', () => {
      expect(FOCUSTRAP_DEFAULTS).toEqual({
        active: true,
        initialFocus: 'auto',
        restoreFocus: true,
      });
    });

    it('should be frozen', () => {
      expect(Object.isFrozen(FOCUSTRAP_DEFAULTS)).toBe(true);
    });
  });
});

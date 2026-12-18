import { mount } from '@vue/test-utils';
import { DtFocustrapDirective } from './focustrap.js';
import { FOCUSTRAP_DEFAULTS, FOCUSTRAP_STATE_KEY } from './focustrap_constants.js';
import { flushPromises } from '@/common/utils';

// ── Helpers ─────────────────────────────────────────────────

const PLUGINS = [DtFocustrapDirective];

function mountDialog (config = true, options = {}) {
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
    attachTo: document.body,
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

  // ── Tab wrapping: radio group boundaries ───────────────

  describe('Tab wrapping: radio group boundaries', () => {
    const LEADING = `
      <input type="radio" name="lead" value="a" data-qa="lead-a" />
      <input type="radio" name="lead" value="b" data-qa="lead-b" checked />
      <input type="radio" name="lead" value="c" data-qa="lead-c" />
    `;
    const TRAILING = `
      <input type="radio" name="trail" value="a" data-qa="trail-a" />
      <input type="radio" name="trail" value="b" data-qa="trail-b" checked />
      <input type="radio" name="trail" value="c" data-qa="trail-c" />
    `;

    const mountTrap = async (inner) => {
      wrapper = mountWithTemplate({ active: true }, `
        <div role="dialog" v-dt-focustrap="config" data-qa="trap" aria-label="Radio dialog">${inner}</div>
      `);
      await flushPromises();
    };
    const el = (qa) => wrapper.find(`[data-qa="${qa}"]`).element;
    const press = async (from, shiftKey = false) => {
      el(from).focus();
      const event = new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true });
      el(from).dispatchEvent(event);
      return event;
    };

    it('should wrap Shift+Tab from the checked radio of a leading group to the last element', async () => {
      await mountTrap(`${LEADING}<button data-qa="end">End</button>`);

      const event = await press('lead-b', true);

      expect(document.activeElement).toBe(el('end'));
      expect(event.defaultPrevented).toBe(true);
    });

    it('should wrap Tab from the last element to the leading group\'s checked radio', async () => {
      await mountTrap(`${LEADING}<button data-qa="end">End</button>`);

      await press('end');

      expect(document.activeElement).toBe(el('lead-b'));
    });

    it('should wrap Tab from the checked radio of a trailing group to the first element', async () => {
      await mountTrap(`<button data-qa="start">Start</button>${TRAILING}`);

      const event = await press('trail-b');

      expect(document.activeElement).toBe(el('start'));
      expect(event.defaultPrevented).toBe(true);
    });

    it('should wrap Shift+Tab from the first element to the trailing group\'s checked radio', async () => {
      await mountTrap(`<button data-qa="start">Start</button>${TRAILING}`);

      await press('start', true);

      expect(document.activeElement).toBe(el('trail-b'));
    });

    it('should treat each unnamed radio as its own group', async () => {
      await mountTrap(`
        <input type="radio" value="a" data-qa="r-a" />
        <input type="radio" value="b" data-qa="r-b" checked />
        <input type="radio" value="c" data-qa="r-c" />
      `);

      const middle = await press('r-b', true);
      expect(middle.defaultPrevented).toBe(false);
      expect(document.activeElement).toBe(el('r-b'));

      await press('r-a', true);
      expect(document.activeElement).toBe(el('r-c'));

      const tabMiddle = await press('r-b');
      expect(tabMiddle.defaultPrevented).toBe(false);

      await press('r-c');
      expect(document.activeElement).toBe(el('r-a'));
    });

    it('should wrap to the first and last radio in DOM order when no radio is checked', async () => {
      await mountTrap(`
        <input type="radio" name="g" value="a" data-qa="r-a" />
        <input type="radio" name="g" value="b" data-qa="r-b" />
        <button data-qa="end">End</button>
        <button data-qa="start2">Start 2</button>
        <input type="radio" name="h" value="a" data-qa="h-a" />
        <input type="radio" name="h" value="b" data-qa="h-b" />
      `);

      await press('h-b');
      expect(document.activeElement).toBe(el('r-a'));

      await press('r-a', true);
      expect(document.activeElement).toBe(el('h-b'));
    });

    it('should keep every radio of an unchecked group as a tab stop when it is interleaved with other stops', async () => {
      await mountTrap(`
        <input type="radio" name="g" value="a" data-qa="g-a" />
        <button data-qa="a">A</button>
        <input type="radio" name="g" value="b" data-qa="g-b" />
      `);

      // Stops: [g-a, A, g-b]. A is in the middle, so Tab from it is not trapped.
      const middle = await press('a');
      expect(middle.defaultPrevented).toBe(false);

      const forward = await press('g-b');
      expect(forward.defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(el('g-a'));

      const back = await press('g-a', true);
      expect(back.defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(el('g-b'));
    });

    it('should not count a same-named radio in a different form as the same group', async () => {
      await mountTrap(`
        <form><input type="radio" name="lead" value="a" data-qa="f1-a" /></form>
        <form>
          <input type="radio" name="lead" value="a" data-qa="f2-a" />
          <input type="radio" name="lead" value="b" data-qa="f2-b" checked />
        </form>
        <button data-qa="end">End</button>
      `);

      // f2-b is in another form than the first element: not on the boundary.
      const event = await press('f2-b', true);
      expect(event.defaultPrevented).toBe(false);
      expect(document.activeElement).toBe(el('f2-b'));

      // Wrapping into the first group must not pick the other form's checked radio.
      await press('end');
      expect(document.activeElement).toBe(el('f1-a'));
    });

    it('should not trap Shift+Tab from a checked radio when an earlier unchecked radio of its group is the first element, and wrap Tab to the first stop (the button)', async () => {
      await mountTrap(`
        <input type="radio" name="g" value="a" data-qa="g-a" />
        <button data-qa="a">A</button>
        <input type="radio" name="g" value="b" data-qa="g-b" checked />
      `);

      // Effective stops: [button A, checked g-b]. A is first, g-b is last.
      const back = await press('g-b', true);
      expect(back.defaultPrevented).toBe(false);
      expect(document.activeElement).toBe(el('g-b'));

      const forward = await press('g-b');
      expect(forward.defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(el('a'));
    });

    describe('with a checked radio between two buttons and unchecked group members at both ends', () => {
      const INTERLEAVED = `
        <input type="radio" name="g" value="a" data-qa="g-a" />
        <button data-qa="a">A</button>
        <input type="radio" name="g" value="b" data-qa="g-b" checked />
        <button data-qa="b">B</button>
        <input type="radio" name="g" value="c" data-qa="g-c" />
      `;

      it('should not trap Tab or Shift+Tab from the checked radio', async () => {
        await mountTrap(INTERLEAVED);

        const back = await press('g-b', true);
        expect(back.defaultPrevented).toBe(false);
        expect(document.activeElement).toBe(el('g-b'));

        const forward = await press('g-b');
        expect(forward.defaultPrevented).toBe(false);
        expect(document.activeElement).toBe(el('g-b'));
      });

      it('should wrap Tab from the last stop (button B) to the first stop (button A)', async () => {
        await mountTrap(INTERLEAVED);

        const event = await press('b');

        expect(event.defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(el('a'));
      });

      it('should wrap Shift+Tab from the first stop (button A) to the last stop (button B)', async () => {
        await mountTrap(INTERLEAVED);

        const event = await press('a', true);

        expect(event.defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(el('b'));
      });
    });

    it('should not count a same-named radio outside the container', async () => {
      const outside = document.createElement('input');
      outside.type = 'radio';
      outside.name = 'lead';
      outside.checked = true;
      document.body.appendChild(outside);

      try {
        await mountTrap(`
          <input type="radio" name="lead" value="a" data-qa="r-a" />
          <button data-qa="end">End</button>
        `);

        await press('end');
        expect(document.activeElement).toBe(el('r-a'));
      } finally {
        outside.remove();
      }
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

import { flushPromises, mount } from '@vue/test-utils';
import DtcOptionBarInstanceBar from './option_bar_instance_bar.vue';

const PART = 'DtSegmentedControlItem';
const INSTANCES = [
  { index: 0, label: 'All' },
  { index: 1, label: 'Favorites', marks: ['v-if', 'v-show'] },
  { index: 2, label: 'Recent' },
];

let wrapper;

afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
  document.body.innerHTML = '';
});

async function mountBar (index) {
  wrapper = mount(DtcOptionBarInstanceBar, {
    attachTo: document.body,
    props: {
      part: PART,
      instances: INSTANCES,
      index,
      // The rail sets the index from the bar's choice, as the combinator does.
      onSelect: next => wrapper.setProps({ index: next }),
    },
  });
  await flushPromises();
}

const button = label => wrapper.get(`[aria-label="${label}"]`);
const nameButton = () => wrapper.get('[data-qa="dtc-instance-bar-name"]');
const rows = () => [...document.querySelectorAll('[role="menuitemradio"]')];

async function openMenu () {
  await nameButton().trigger('click');
  await flushPromises();
}

describe('DtcOptionBarInstanceBar', function () {
  it('names the edited item and its place, marked with the outline\'s icon', async function () {
    await mountBar(1);
    // The target icon in the tertiary color, like the preset picker's bookmark.
    expect(nameButton().find('svg.d-icon--target').classes()).toContain('d-fc-tertiary');
    // Normal weight, like the preset picker's value, instead of the button's own.
    expect(nameButton().findAll('.d-text--fw-normal')).toHaveLength(2);
    expect(nameButton().text()).toContain('Favorites');
    expect(nameButton().text()).toContain('2/3');
    // The name holds the visible text as shown, for speech input.
    expect(nameButton().attributes('aria-label')).toBe(`${PART}: Favorites 2/3. Choose another`);
  });

  it('uses current Dialtone names: the start icon slot, d-g-100 and d-bar-0', async function () {
    await mountBar(1);
    for (const label of [`Previous ${PART}`, `Next ${PART}`]) {
      expect(button(label).find('[data-qa="dt-button-start-icon"]').exists()).toBe(true);
    }
    expect(nameButton().classes()).toContain('d-bar-0');
    expect(nameButton().get('.d-btn__label').classes()).toContain('d-g-100');
  });

  it('steps with Previous and Next, and stops at the ends with focus on the name', async function () {
    await mountBar(1);
    await button(`Next ${PART}`).trigger('click');
    await flushPromises();
    expect(wrapper.props('index')).toBe(2);
    expect(button(`Next ${PART}`).element.disabled).toBe(true);
    expect(document.activeElement).toBe(nameButton().element);
    await button(`Previous ${PART}`).trigger('click');
    await button(`Previous ${PART}`).trigger('click');
    await flushPromises();
    expect(wrapper.props('index')).toBe(0);
    expect(button(`Previous ${PART}`).element.disabled).toBe(true);
    expect(document.activeElement).toBe(nameButton().element);
  });

  it('lists the items as radio menu items, the edited one checked, each on one line', async function () {
    await mountBar(1);
    await openMenu();
    expect(rows().map(row => row.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false']);
    expect(rows().map(row => row.querySelector('.d-truncate')?.textContent.trim()))
      .toEqual(['All', 'Favorites', 'Recent']);
    // Render directives as quiet code text on the row's line, not badges.
    const marks = rows()[1].querySelector('[data-qa="dtc-instance-bar-marks"]');
    expect(marks.textContent.trim()).toBe('v-if v-show');
    expect([...marks.classList])
      .toEqual(expect.arrayContaining(['d-text-code--xs', 'd-text--tone-secondary', 'd-truncate']));
    expect(rows()[1].querySelector('.d-badge')).toBeNull();
    // A long name ends in an ellipsis in its row; the browser's own tooltip shows all of it.
    expect(rows().map(row => row.getAttribute('title'))).toEqual(['All', 'Favorites', 'Recent']);
    expect(rows()[1].querySelector('.d-truncate').parentElement.classList).toContain('d-wmn0');
    rows()[2].click();
    await flushPromises();
    expect(wrapper.props('index')).toBe(2);
  });

  it('opens the menu as wide as the name button, up to 352px tall, with the Dialtone scrollbar', async function () {
    await mountBar(1);
    expect(wrapper.findComponent({ name: 'DtDropdown' }).props()).toMatchObject({
      contentWidth: 'anchor',
      maxHeight: 'var(--dt-layout-550)',
      scrollbar: true,
    });
  });

  it('previews the row under the pointer or keyboard while the menu is open, and stops after', async function () {
    await mountBar(0);
    await openMenu();
    rows()[2].dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
    rows()[1].dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    rows()[1].dispatchEvent(new MouseEvent('mouseleave'));
    await flushPromises();
    expect(wrapper.emitted('preview')).toEqual([[2], [1], [null]]);
  });
});

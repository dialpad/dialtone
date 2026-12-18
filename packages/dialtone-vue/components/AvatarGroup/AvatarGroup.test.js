import { mount } from '@vue/test-utils';
import { TransitionGroup, defineComponent, h } from 'vue';
import { LocaleManager, RawBundleSource, MemoryStorageWrapper } from '@dialpad/i18n';
import { DialtoneLocalization } from '@/localization';
import enUS from '@/localization/en-US.ftl?raw';
import { DtAvatar } from '@/components/Avatar';
import DtAvatarGroup from './AvatarGroup.vue';
import { resetAvatarGroupWarnings } from './Composables/UseAvatarGroupWarnings';
import { correctPin, measureItem, pinLeavingItem, whenOwnTransitionsEnd } from './Utils';

// @dialpad/i18n wraps each placeable in Unicode isolation marks.
const fsi = (text) => `⁨${text}⁩`;
const more = (count) => `${fsi(count)} more`;
const labeled = (names, label = 'Participants') => `${fsi(label)}: ${fsi(names)}`;

const person = (index, extra = {}) => ({ id: `p${index}`, name: `Person ${index}`, ...extra });
const people = (count) => Array.from({ length: count }, (_, i) => person(i + 1));

// An app's own avatar component, as consumers write them: it takes its own
// props and forwards everything else (avatarProps) to a DtAvatar inside.
const ContactAvatar = defineComponent({
  name: 'ContactAvatar',
  inheritAttrs: false,
  props: { contact: { type: Object, required: true } },
  render () {
    return h('span', { 'data-qa': 'contact-avatar' }, [
      h(DtAvatar, { ...this.$attrs, fullName: this.contact.displayName }),
    ]);
  },
});

// animate is on by default; the tests that don't cover it run without, as the group did before.
const baseProps = { label: 'Participants', animate: false };
const baseAttrs = {};

let mockProps = {};
let mockAttrs = {};
let mockSlots = {};

describe('DtAvatarGroup Tests', () => {
  let wrapper;
  let warnSpy;

  const updateWrapper = () => {
    wrapper = mount(DtAvatarGroup, {
      props: { ...baseProps, items: people(3), ...mockProps },
      attrs: { ...baseAttrs, ...mockAttrs },
      slots: { ...mockSlots },
      global: { stubs: { 'transition-group': false } },
    });
  };

  const root = () => wrapper.find('[data-qa="dt-avatar-group"]');
  const items = () => wrapper.findAll('[data-qa="dt-avatar-group-item"]');
  const avatars = () => wrapper.findAll('[data-qa="dt-avatar"]');
  const tile = () => wrapper.find('[data-qa="dt-avatar-group-overflow"]');
  const tileItem = () => wrapper.find('[data-qa="dt-avatar-group-overflow-item"]');
  const tileText = () => wrapper.find('[data-qa="dt-avatar-group-overflow-text"]');
  const srText = () => wrapper.find('[data-qa="dt-avatar-group-sr-text"]');
  const srMore = () => wrapper.find('[data-qa="dt-avatar-group-sr-more"]');
  const canvasOf = (avatar) => avatar.element.firstElementChild;
  const warned = (text) => warnSpy.mock.calls.some(([message]) => String(message).includes(text));

  beforeEach(() => {
    resetAvatarGroupWarnings();
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    updateWrapper();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    mockProps = {};
    mockAttrs = {};
    mockSlots = {};
  });

  describe('Presentation Tests', () => {
    it('renders the root with an avatar per item, in the given order', () => {
      mockProps = { items: [{ id: 'z', name: 'Zed Young' }, { id: 'a', name: 'Amy Brown' }] };
      updateWrapper();
      expect(root().exists()).toBe(true);
      expect(avatars().map((avatar) => avatar.text())).toEqual(['ZY', 'AB']);
      expect(items()).toHaveLength(2);
    });

    it('binds attrs to the root', () => {
      mockAttrs = { class: 'my-group', 'data-test': 'x' };
      updateWrapper();
      expect(root().classes()).toEqual(expect.arrayContaining(['d-avatar-group', 'my-group']));
      expect(root().attributes('data-test')).toBe('x');
    });

    it('sets the animate class on the root only with animate', () => {
      expect(root().classes()).not.toContain('d-avatar-group--animate');
      mockProps = { animate: true };
      updateWrapper();
      expect(root().classes()).toContain('d-avatar-group--animate');
    });

    it('sets the overlap and expand classes on the root', () => {
      mockProps = { overlap: 'compact', expandOnHover: true };
      updateWrapper();
      expect(root().classes()).toEqual(expect.arrayContaining(['d-avatar-group--compact', 'd-avatar-group--expand-on-hover']));
    });

    describe('Overlap', () => {
      const overlapClasses = () => root().classes().filter((name) => ['d-avatar-group--compact', 'd-avatar-group--no-overlap'].includes(name));

      it.each([
        { overlap: 'default', classes: [] },
        { overlap: 'compact', classes: ['d-avatar-group--compact'] },
        { overlap: 'none', classes: ['d-avatar-group--no-overlap'] },
      ])('sets the modifier class for overlap $overlap: $classes', ({ overlap, classes }) => {
        mockProps = { overlap, total: 10 };
        updateWrapper();
        expect(overlapClasses()).toEqual(classes);
      });

      it('defaults to default overlap, with no modifier class', () => {
        expect(DtAvatarGroup.props.overlap.default).toBe('default');
        expect(overlapClasses()).toEqual([]);
      });

      it('validates the overlap values', () => {
        const { validator } = DtAvatarGroup.props.overlap;
        ['default', 'compact', 'none'].forEach((value) => expect(validator(value)).toBe(true));
        ['wide', 'tight', 'spacing', ''].forEach((value) => expect(validator(value)).toBe(false));
      });

      it('no longer has a spacing prop: it is not a prop, and it lands on the root as an attribute', () => {
        expect(DtAvatarGroup.props.spacing).toBeUndefined();
        mockAttrs = { spacing: 'compact' };
        updateWrapper();
        expect(overlapClasses()).toEqual([]);
        expect(root().attributes('spacing')).toBe('compact');
      });

    });

    it('sets no inline style on the root: the raise is a CSS token, and the consumer\'s own style passes through', () => {
      mockProps = { total: 10 };
      updateWrapper();
      expect(root().attributes('style')).toBeUndefined();
      mockAttrs = { style: 'margin-block-start: 4px' };
      updateWrapper();
      expect(root().element.style.getPropertyValue('margin-block-start')).toBe('4px');
    });

    it('gives every item, the tile included, the avatar size class, which sizes the overlap, the translation, the cut-out and the hover strip', () => {
      mockProps = { size: 400, total: 10 };
      updateWrapper();
      [...items(), tileItem()].forEach((item) => expect(item.classes()).toContain('d-avatar--size-400'));
    });

    it('has no default slot', () => {
      mockSlots = { default: () => h('span', 'not rendered') };
      updateWrapper();
      expect(wrapper.text()).not.toContain('not rendered');
      expect(avatars()).toHaveLength(3);
    });

    describe('Counting', () => {
      it.each([
        { case: 'more items than max', count: 5, props: {}, shown: 3, tile: '+2' },
        { case: 'never "+1": one hidden avatar shows instead', count: 4, props: {}, shown: 4, tile: null },
        { case: 'max 0', count: 3, props: { max: 0 }, shown: 0, tile: '3' },
        { case: 'max 0 with one item', count: 1, props: { max: 0 }, shown: 1, tile: null },
        { case: 'total above the items', count: 3, props: { total: 137 }, shown: 3, tile: '+134' },
        { case: '"+1" when the hidden person is not in items', count: 3, props: { total: 4 }, shown: 3, tile: '+1' },
        { case: 'total below the items uses the items', count: 4, props: { total: 2, max: 2 }, shown: 2, tile: '+2' },
        { case: 'an invalid max uses the default', count: 5, props: { max: -1 }, shown: 3, tile: '+2' },
        { case: 'a fractional max uses the default', count: 5, props: { max: 2.5 }, shown: 3, tile: '+2' },
        { case: 'an invalid total is ignored', count: 3, props: { total: 7.5 }, shown: 3, tile: null },
      ])('$case', ({ count, props, shown, tile: expectedTile }) => {
        mockProps = { items: people(count), ...props };
        updateWrapper();
        expect(items()).toHaveLength(shown);
        if (expectedTile) {
          expect(tileText().text()).toBe(expectedTile);
        } else {
          expect(tile().exists()).toBe(false);
        }
      });

      it('warns when total is below the number of items', () => {
        mockProps = { items: people(4), total: 2 };
        updateWrapper();
        expect(warned('total (2) is below the number of items (4)')).toBe(true);
      });

      it('renders nothing when there is nobody', () => {
        mockProps = { items: [] };
        updateWrapper();
        expect(root().exists()).toBe(false);
      });

      it('renders the tile alone when there are no items but a total', () => {
        mockProps = { items: [], total: 5 };
        updateWrapper();
        expect(items()).toHaveLength(0);
        expect(tileText().text()).toBe('5');
        expect(root().attributes('aria-label')).toBe(labeled(`${fsi(5)} people`));
      });

      it('does not render items past the shown ones at all', () => {
        const rendered = [];
        mockProps = { items: people(10) };
        mockSlots = {
          avatar: ({ item, avatarProps }) => {
            rendered.push(item.id);
            return h(DtAvatar, { ...avatarProps, fullName: item.name });
          },
        };
        updateWrapper();
        expect(rendered).toEqual(['p1', 'p2', 'p3']);
        expect(avatars()).toHaveLength(3);
        expect(wrapper.html()).not.toContain('P4');
      });
    });

    describe('Default rendering', () => {
      it('renders a DtAvatar from the item, with an empty image-alt', () => {
        mockProps = { items: [person(1, { imageSrc: 'a.png', seed: 'seed-1' })] };
        updateWrapper();
        const avatar = wrapper.findComponent(DtAvatar);
        expect(avatar.props()).toEqual(expect.objectContaining({
          fullName: 'Person 1',
          imageSrc: 'a.png',
          imageAlt: '',
          seed: 'seed-1',
        }));
        expect(wrapper.find('[data-qa="dt-avatar-image"]').attributes('alt')).toBe('');
      });

      it('does not pass an item\'s color to DtAvatar', () => {
        mockProps = { items: [person(1, { color: '540' })] };
        updateWrapper();
        expect(wrapper.findComponent(DtAvatar).props('color')).not.toBe('540');
      });

      it.each([
        { case: 'a string', avatarClass: 'my-avatar', expected: ['my-avatar'] },
        { case: 'an object', avatarClass: { 'my-avatar': true, 'not-this': false }, expected: ['my-avatar'] },
        { case: 'an array', avatarClass: ['my-avatar', 'other-avatar'], expected: ['my-avatar', 'other-avatar'] },
      ])('adds avatarClass as $case to every avatar, with the group\'s class', ({ avatarClass, expected }) => {
        mockProps = { avatarClass };
        updateWrapper();
        expect(avatars()).toHaveLength(3);
        avatars().forEach((avatar) => {
          expect(avatar.classes()).toEqual(expect.arrayContaining(['d-avatar-group__avatar', ...expected]));
          expect(avatar.classes()).not.toContain('not-this');
        });
      });

      it('adds no extra class to the avatars without avatarClass', () => {
        mockProps = {};
        updateWrapper();
        expect(avatars()).toHaveLength(3);
        const base = ['d-avatar', 'd-avatar--size-300'];
        const expected = [
          [...base, 'd-avatar-group__avatar', 'd-avatar-group__avatar--first'],
          [...base, 'd-avatar-group__avatar'],
          [...base, 'd-avatar-group__avatar'],
        ];
        avatars().forEach((avatar, i) => {
          expect([...avatar.classes()].sort()).toEqual([...expected[i]].sort());
        });
      });

      it('adds avatarClass to a wrapper in #avatar that forwards avatarProps', () => {
        mockProps = { avatarClass: 'my-avatar' };
        mockSlots = {
          avatar: ({ item, avatarProps }) => h(ContactAvatar, { ...avatarProps, contact: { displayName: item.name } }),
        };
        updateWrapper();
        expect(avatars()).toHaveLength(3);
        avatars().forEach((avatar) => {
          expect(avatar.classes()).toEqual(expect.arrayContaining(['d-avatar-group__avatar', 'my-avatar']));
        });
      });

      it('passes no presence, group or overlay', () => {
        const avatar = wrapper.findComponent(DtAvatar);
        expect(avatar.props()).toEqual(expect.objectContaining({
          presence: '',
          group: undefined,
          overlayText: '',
        }));
        expect(wrapper.find('[data-qa="dt-presence"]').exists()).toBe(false);
      });

      it('applies the group size to every avatar', () => {
        mockProps = { size: 400 };
        updateWrapper();
        avatars().forEach((avatar) => expect(avatar.classes()).toContain('d-avatar--size-400'));
      });

      it('does not warn about avatarProps or focusable content', () => {
        expect(warned('avatarProps')).toBe(false);
        expect(warned('focusable')).toBe(false);
      });
    });

    describe('itemKey', () => {
      const reorder = async (list) => {
        await wrapper.setProps({ items: [list[1], list[0]] });
      };

      it('keys items by id by default, so their elements move with them', async () => {
        const list = [person(1), person(2)];
        mockProps = { items: list };
        updateWrapper();
        const [first, second] = items().map((item) => item.element);
        await reorder(list);
        expect(items().map((item) => item.element)).toEqual([second, first]);
      });

      it('keys items by index without an id', async () => {
        const list = [{ name: 'Amy Brown' }, { name: 'Zed Young' }];
        mockProps = { items: list };
        updateWrapper();
        const [first, second] = items().map((item) => item.element);
        await reorder(list);
        expect(items().map((item) => item.element)).toEqual([first, second]);
        expect(avatars().map((avatar) => avatar.text())).toEqual(['ZY', 'AB']);
      });

      it('keeps an index fallback key apart from an id equal to that index', () => {
        mockProps = { items: [{ id: 1, name: 'Amy Brown' }, { name: 'Zed Young' }] };
        updateWrapper();
        expect(avatars().map((avatar) => avatar.text())).toEqual(['AB', 'ZY']);
        expect(warned('itemKey returned the same key')).toBe(false);
        expect(warned('Duplicate keys')).toBe(false);
      });

      it('keeps the index fallback key of a custom itemKey apart from item keys', () => {
        mockProps = {
          items: [{ uid: 1, name: 'Amy Brown' }, { name: 'Zed Young' }],
          itemKey: (item) => item.uid,
        };
        updateWrapper();
        expect(avatars().map((avatar) => avatar.text())).toEqual(['AB', 'ZY']);
        expect(warned('itemKey returned the same key')).toBe(false);
        expect(warned('Duplicate keys')).toBe(false);
      });

      it('keys items with a custom itemKey', async () => {
        const list = [{ uid: 'a', name: 'Amy Brown' }, { uid: 'z', name: 'Zed Young' }];
        mockProps = { items: list, itemKey: (item) => item.uid };
        updateWrapper();
        const [first, second] = items().map((item) => item.element);
        await reorder(list);
        expect(items().map((item) => item.element)).toEqual([second, first]);
      });

      it('passes the item and its index to itemKey', () => {
        const itemKey = vi.fn((item, index) => `k${index}`);
        mockProps = { itemKey };
        updateWrapper();
        expect(itemKey).toHaveBeenCalledWith(people(3)[1], 1);
      });

      it('warns about duplicate keys', () => {
        mockProps = { items: [person(1, { id: 'same' }), person(2, { id: 'same' })] };
        updateWrapper();
        expect(warned('itemKey returned the same key for two items')).toBe(true);
      });

      it('does not warn when keys are unique', () => {
        expect(warned('itemKey returned the same key')).toBe(false);
      });
    });

    describe('Tile', () => {
      it.each([
        { total: 1002, text: '+999' },
        { total: 1003, text: '+1K' },
        { total: 1253, text: '+1.2K' },
        { total: 120003, text: '+120K' },
      ])('shows $text for $total people', ({ total, text }) => {
        mockProps = { total };
        updateWrapper();
        expect(tileText().text()).toBe(text);
      });

      it.each([100, 150])('shows "+N", in small text, at size %s', (size) => {
        mockProps = { size, total: 10 };
        updateWrapper();
        expect(tileText().text()).toBe('+7');
        expect(tileText().element.parentElement.classList.contains('d-avatar-group__overflow--small-text')).toBe(true);
      });

      it.each([
        { size: 100, total: 15, text: '+12' },
        { size: 100, total: 123, text: '+120' },
        { size: 100, total: 1253, text: '+1.2K' },
        { size: 150, total: 15, text: '+12' },
        { size: 150, total: 123, text: '+120' },
        { size: 150, total: 1253, text: '+1.2K' },
      ])('shows $text next to avatars at size $size', ({ size, total, text }) => {
        mockProps = { size, total };
        updateWrapper();
        expect(items()).toHaveLength(3);
        expect(tileText().text()).toBe(text);
      });

      it('marks the tile, and not the avatars, so only the tile grows to fit its count', () => {
        mockProps = { total: 10 };
        updateWrapper();
        expect(canvasOf(tile()).classList).toContain('d-avatar-group__tile-canvas');
        expect(avatars()).toHaveLength(3);
        avatars().forEach((avatar) => {
          expect(canvasOf(avatar).classList).not.toContain('d-avatar-group__tile-canvas');
        });
      });

      it('shows the compact total without "+" when max is 0', () => {
        mockProps = { items: [], max: 0, total: 1253 };
        updateWrapper();
        expect(tileText().text()).toBe('1.2K');
      });

      it.each([100, 150])('shows the number without "+", in small text, at size %s when max is 0', (size) => {
        mockProps = { items: people(3), max: 0, size };
        updateWrapper();
        expect(tileText().text()).toBe('3');
        expect(tileText().element.parentElement.classList.contains('d-avatar-group__overflow--small-text')).toBe(true);
      });

      it('shows the count at size 200', () => {
        mockProps = { size: 200, total: 10 };
        updateWrapper();
        expect(tileText().text()).toBe('+7');
      });

      it('uses the group size for the tile', () => {
        mockProps = { size: 500, total: 10 };
        updateWrapper();
        expect(tile().classes()).toContain('d-avatar--size-500');
      });

      it.each([
        { total: 102, small: false },
        { total: 103, small: true },
      ])('uses smaller text from 3 digits ($total people → $small)', ({ total, small }) => {
        mockProps = { total };
        updateWrapper();
        expect(tileText().element.parentElement.classList.contains('d-avatar-group__overflow--small-text')).toBe(small);
      });

      it('hides the visible "+N" from screen readers', () => {
        mockProps = { total: 10 };
        updateWrapper();
        expect(tileText().attributes('aria-hidden')).toBe('true');
      });

      it('isolates the visible count as left to right, so "+9" keeps its plus first in RTL', () => {
        mockProps = { total: 12 };
        updateWrapper();
        const count = wrapper.find('[data-qa="dt-avatar-group-overflow-count"]');
        expect(count.text()).toBe('+9');
        expect(count.attributes('dir')).toBe('ltr');
        expect(tileText().attributes('dir')).toBeUndefined();
        expect(count.element.parentElement).toBe(tileText().element);
      });

      it('isolates the compact count as left to right', () => {
        mockProps = { total: 1253 };
        updateWrapper();
        const count = wrapper.find('[data-qa="dt-avatar-group-overflow-count"]');
        expect(count.text()).toBe('+1.2K');
        expect(count.attributes('dir')).toBe('ltr');
      });

      it('leaves the overflow slot\'s content as it is, with no isolation added', () => {
        mockSlots = { overflow: () => 'custom' };
        mockProps = { total: 12 };
        updateWrapper();
        expect(tileText().text()).toBe('custom');
        expect(wrapper.find('[data-qa="dt-avatar-group-overflow-count"]').exists()).toBe(false);
      });

      it('replaces the content with the overflow slot, scoped with hiddenItems, hiddenCount, total and text', () => {
        let bindings;
        const list = people(5);
        mockProps = { items: list, max: 2, total: 9, overflowClass: 'my-overflow' };
        mockSlots = { overflow: (data) => { bindings = data; return 'custom'; } };
        updateWrapper();
        expect(tileText().text()).toBe('custom');
        expect(tileText().classes()).toContain('my-overflow');
        expect(bindings).toEqual({ hiddenItems: list.slice(2), hiddenCount: 7, total: 9, text: '+7' });
      });

      it.each([
        { case: 'a count', props: { total: 12 }, text: '+9' },
        { case: 'a compact count', props: { total: 1253 }, text: '+1.2K' },
        { case: 'the total, when no avatar is shown', props: { max: 0, total: 12 }, text: '12' },
        { case: '"+1" for one person who is not in items', props: { total: 4 }, text: '+1' },
      ])('gives the overflow slot the tile\'s own text for $case', ({ props, text }) => {
        let bound;
        mockProps = props;
        mockSlots = { overflow: ({ text: shown }) => { bound = shown; return shown; } };
        updateWrapper();
        expect(bound).toBe(text);
        expect(tileText().text()).toBe(text);
      });
    });

    describe('Paint order and cut-outs', () => {
      beforeEach(() => {
        mockProps = { total: 10 };
      });

      // The cut-out classes on each visual item's canvas, such as 'cut-end'.
      const cutsOf = (visual) => visual.map((avatar) => [...canvasOf(avatar).classList]
        .filter((name) => name.startsWith('d-avatar-group__canvas--cut-'))
        .map((name) => name.replace('d-avatar-group__canvas--', '')));

      it('puts the last item in front: each earlier item is cut on its inline-end side, and the tile is never cut', () => {
        updateWrapper();
        expect(cutsOf([...avatars(), tile()])).toEqual([['cut-end'], ['cut-end'], ['cut-end'], []]);
      });

      it('cuts every avatar but the last without a tile', () => {
        mockProps = { items: people(3) };
        updateWrapper();
        expect(tile().exists()).toBe(false);
        expect(cutsOf(avatars())).toEqual([['cut-end'], ['cut-end'], []]);
      });

      it('cuts nothing with overlap none: no avatar and no tile gets a cut-out class', () => {
        mockProps = { overlap: 'none', total: 10 };
        updateWrapper();
        expect(cutsOf([...avatars(), tile()])).toEqual([[], [], [], []]);
        mockProps = { overlap: 'none', items: people(3) };
        updateWrapper();
        expect(cutsOf(avatars())).toEqual([[], [], []]);
        mockProps = { overlap: 'none', interactive: true, overflowInteractive: true, size: 300, total: 10 };
        updateWrapper();
        expect(cutsOf([...avatars(), tile()])).toEqual([[], [], [], []]);
      });

      it('still gives every avatar its own canvas class and the first avatar its modifier with overlap none', () => {
        mockProps = { overlap: 'none', total: 10 };
        updateWrapper();
        [...avatars(), tile()].forEach((avatar) => expect(canvasOf(avatar).classList).toContain('d-avatar-group__canvas'));
        expect(avatars()[0].classes()).toContain('d-avatar-group__avatar--first');
      });

      it('cuts a single avatar before the tile, and nothing when the tile is alone', () => {
        mockProps = { items: people(1), total: 10 };
        updateWrapper();
        expect(cutsOf([...avatars(), tile()])).toEqual([['cut-end'], []]);
        mockProps = { max: 0, items: people(5), total: undefined };
        updateWrapper();
        expect(items()).toHaveLength(0);
        expect(cutsOf([tile()])).toEqual([[]]);
      });

      describe('Item index, which the spread moves each item by', () => {
        const indexesOf = (elements) => elements.map((item) => item.element.style.getPropertyValue('--avatar-group-item-index'));

        it('counts each avatar from 0, then the tile', () => {
          updateWrapper();
          expect(indexesOf([...items(), tileItem()])).toEqual(['0', '1', '2', '3']);
        });

        it('gives the tile the number of avatars when it is alone', () => {
          mockProps = { max: 0, items: people(5), total: undefined };
          updateWrapper();
          expect(indexesOf([tileItem()])).toEqual(['0']);
        });

        it('counts avatars from 0 without a tile', () => {
          mockProps = { items: people(3) };
          updateWrapper();
          expect(indexesOf(items())).toEqual(['0', '1', '2']);
        });
      });

      it('removes the overlap from the first avatar only', () => {
        updateWrapper();
        const visual = [...avatars(), tile()];
        expect(visual.map((avatar) => avatar.classes().includes('d-avatar-group__avatar--first')))
          .toEqual([true, false, false, false]);
        visual.forEach((avatar) => expect(avatar.classes()).toContain('d-avatar-group__avatar'));
      });
    });

    describe('Avatar slot', () => {
      it('receives the item, its index and avatarProps', () => {
        const scopes = [];
        mockProps = { size: 400 };
        mockSlots = {
          avatar: (scope) => {
            scopes.push(scope);
            return h(DtAvatar, scope.avatarProps);
          },
        };
        updateWrapper();
        expect(scopes.map(({ item, index }) => [item, index])).toEqual(people(3).map((item, index) => [item, index]));
        expect(Object.keys(scopes[1].avatarProps).sort()).toEqual(['avatarClass', 'canvasClass', 'size']);
        expect(scopes[1].avatarProps.size).toBe(400);
      });

      it('gives a wrapper that forwards avatarProps the group\'s classes and size', () => {
        const contacts = [{ id: 'c1', displayName: 'Ada Lovelace' }, { id: 'c2', displayName: 'Alan Turing' }];
        mockProps = { items: contacts, itemName: (contact) => contact.displayName, size: 400 };
        mockSlots = { avatar: ({ item, avatarProps }) => h(ContactAvatar, { contact: item, ...avatarProps }) };
        updateWrapper();
        expect(wrapper.findAll('[data-qa="contact-avatar"]')).toHaveLength(2);
        const [first, second] = avatars();
        expect(first.classes()).toEqual(expect.arrayContaining(['d-avatar-group__avatar', 'd-avatar-group__avatar--first', 'd-avatar--size-400']));
        expect(canvasOf(first).classList).toContain('d-avatar-group__canvas--cut-end');
        expect(canvasOf(second).classList).not.toContain('d-avatar-group__canvas--cut-end');
        expect(root().attributes('aria-label')).toBe(labeled('Ada Lovelace and Alan Turing'));
        expect(warned('avatarProps')).toBe(false);
      });

      it('warns in development when avatarProps are not bound', () => {
        mockSlots = { avatar: ({ item }) => h(DtAvatar, { fullName: item.name }) };
        updateWrapper();
        expect(warned('An avatar didn\'t get avatarProps')).toBe(true);
      });

      it('warns when the slot renders something other than a DtAvatar', () => {
        mockSlots = { avatar: ({ item }) => h('img', { src: 'a.png', alt: item.name }) };
        updateWrapper();
        expect(warned('An avatar didn\'t get avatarProps')).toBe(true);
      });

      it('checks again after an update', async () => {
        const unbound = { value: false };
        mockSlots = {
          avatar: ({ item, avatarProps }) => h(DtAvatar, unbound.value ? { fullName: item.name } : avatarProps),
        };
        updateWrapper();
        expect(warned('avatarProps')).toBe(false);
        unbound.value = true;
        await wrapper.setProps({ items: people(2) });
        expect(warned('An avatar didn\'t get avatarProps')).toBe(true);
      });

      it('warns in development about something focusable in a group that is not interactive', () => {
        mockSlots = { avatar: ({ avatarProps }) => [h(DtAvatar, avatarProps), h('button', 'Badge')] };
        updateWrapper();
        expect(warned('An avatar has something focusable in it')).toBe(true);
      });

      it('does not warn about focusable avatars when the group is interactive', () => {
        mockProps = { interactive: true, size: 400 };
        mockSlots = { avatar: ({ avatarProps }) => h(DtAvatar, avatarProps) };
        updateWrapper();
        expect(warned('focusable')).toBe(false);
      });

      it.each([
        { case: 'a button', extra: () => h('button', 'Badge') },
        { case: 'a link', extra: () => h('a', { href: '#profile' }, 'Profile') },
        { case: 'an element with a tabindex', extra: () => h('span', { tabindex: 0 }, 'Badge') },
      ])('warns in development about $case next to the avatar\'s own button when the group is interactive', ({ extra }) => {
        mockProps = { interactive: true, size: 400 };
        mockSlots = { avatar: ({ avatarProps }) => [h(DtAvatar, avatarProps), extra()] };
        updateWrapper();
        expect(warned('An avatar has something focusable in it besides its own button')).toBe(true);
        expect(warned('the group isn\'t interactive')).toBe(false);
      });

      it('warns about a second button in an interactive group after an update', async () => {
        const extra = { value: false };
        mockProps = { interactive: true, size: 400 };
        mockSlots = { avatar: ({ avatarProps }) => [h(DtAvatar, avatarProps), extra.value ? h('button', 'Badge') : null] };
        updateWrapper();
        expect(warned('besides its own button')).toBe(false);
        extra.value = true;
        await wrapper.setProps({ items: people(2) });
        expect(warned('besides its own button')).toBe(true);
      });
    });
  });

  describe('Accessibility Tests', () => {
    describe('Nothing focusable (A)', () => {
      it('is one image named by the label, the names and the exact remainder', () => {
        mockProps = { total: 137 };
        updateWrapper();
        expect(root().attributes('role')).toBe('img');
        expect(root().attributes('aria-label'))
          .toBe(labeled(`Person 1, Person 2, Person 3, and ${more(134)}`));
      });

      it('has no "more" part without a remainder', () => {
        expect(root().attributes('aria-label')).toBe(labeled('Person 1, Person 2, and Person 3'));
      });

      it('announces the exact remainder, not the compact one', () => {
        mockProps = { total: 1256 };
        updateWrapper();
        expect(tileText().text()).toBe('+1.2K');
        expect(root().attributes('aria-label'))
          .toBe(labeled(`Person 1, Person 2, Person 3, and ${more('1,253')}`));
      });

      it('names people with a custom itemName', () => {
        mockProps = { items: [{ id: 'a', displayName: 'Ada Lovelace' }], itemName: (item) => item.displayName };
        updateWrapper();
        expect(root().attributes('aria-label')).toBe(labeled('Ada Lovelace'));
        expect(avatars()[0].text()).toBe('AL');
      });

      it('does not use other fields as a fallback name', () => {
        mockProps = { items: [{ id: 'a', fullName: 'Not Used', imageAlt: 'Not used' }] };
        updateWrapper();
        expect(root().attributes('aria-label')).toBe(labeled(`${fsi(1)} person`));
      });

      it.each([
        { case: 'no name', item: { id: 'x' } },
        { case: 'an empty name', item: { id: 'x', name: '' } },
        { case: 'a blank name', item: { id: 'x', name: '  ' } },
      ])('adds an item with $case to the remainder and warns', ({ item }) => {
        mockProps = { items: [person(1), item, person(3)] };
        updateWrapper();
        expect(root().attributes('aria-label')).toBe(labeled(`Person 1, Person 3, and ${more(1)}`));
        expect(warned('An item has no name and is counted in the remainder')).toBe(true);
      });

      it('counts people when nobody shown has a name', () => {
        mockProps = { items: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] };
        updateWrapper();
        expect(root().attributes('aria-label')).toBe(labeled(`${fsi(3)} people`));
      });

      it('does not name the avatars themselves', () => {
        avatars().forEach((avatar) => expect(avatar.attributes('aria-label')).toBeUndefined());
      });

      it('is the names alone without a label, and warns', () => {
        mockProps = { label: undefined };
        updateWrapper();
        expect(root().attributes('aria-label')).toBe('Person 1, Person 2, and Person 3');
        expect(warned('Set label')).toBe(true);
      });

      it('does not warn about the label or names when they are set', () => {
        expect(warned('Set label')).toBe(false);
        expect(warned('has no name')).toBe(false);
      });

      describe('In another locale', () => {
        const localization = new DialtoneLocalization();
        const englishI18n = localization.i18n;

        // As FilterPill's tests do: a Spanish resource without the new keys, so
        // the strings fall back to English, as they will until the sync adds them.
        beforeEach(() => {
          const manager = new LocaleManager({
            bundleSource: new RawBundleSource({
              resources: RawBundleSource.builtResources([
                ['en-US', 'avatar-group-test', enUS],
                ['es-LA', 'avatar-group-test', 'TEST_ONLY_MESSAGE = Fixture without DtAvatarGroup keys'],
              ]),
            }),
            allowedLocales: ['en-US', 'es-LA'],
            fallbackLocale: 'en-US',
            preferredLocale: 'es-LA',
            namespaces: ['avatar-group-test'],
            storageWrapper: new MemoryStorageWrapper(),
          });
          localization.i18n = manager.useI18N('avatar-group-test');
          vi.spyOn(DialtoneLocalization.prototype, 'currentLocale', 'get').mockReturnValue('es-LA');
        });

        afterEach(() => {
          localization.i18n = englishI18n;
        });

        it('falls back to English strings with that locale\'s list punctuation', () => {
          mockProps = { total: 137 };
          updateWrapper();
          expect(root().attributes('aria-label'))
            .toBe(labeled(`Person 1, Person 2, Person 3 y ${more(134)}`));
        });
      });
    });

    describe('Only the tile is focusable (B)', () => {
      beforeEach(() => {
        mockProps = { total: 137, overflowInteractive: true };
        updateWrapper();
      });

      it('has no role and says the names without the remainder', () => {
        expect(root().attributes('role')).toBeUndefined();
        expect(root().attributes('aria-label')).toBeUndefined();
        expect(srText().text()).toBe(labeled('Person 1, Person 2, and Person 3'));
        expect(srText().classes()).toContain('sr-only');
      });

      it('hides the avatars', () => {
        items().forEach((item) => expect(item.attributes('aria-hidden')).toBe('true'));
      });

      it('makes the tile a button in the same root, named by the exact count', () => {
        expect(tile().element.tagName).toBe('BUTTON');
        expect(root().element.contains(tile().element)).toBe(true);
        expect(tile().attributes('aria-label')).toBe(more(134));
      });

      it('names the button by the visible compact count from 1,000', () => {
        mockProps = { total: 1253, overflowInteractive: true };
        updateWrapper();
        expect(tile().attributes('aria-label')).toBe(more('1.2K'));
      });

      it('binds overflowButtonAttrs onto the button', () => {
        mockProps = {
          total: 137,
          overflowInteractive: true,
          overflowButtonAttrs: { 'aria-expanded': 'false', 'aria-controls': 'popover-1', 'aria-haspopup': 'dialog' },
        };
        updateWrapper();
        expect(tile().attributes()).toEqual(expect.objectContaining({
          'aria-expanded': 'false',
          'aria-controls': 'popover-1',
          'aria-haspopup': 'dialog',
        }));
      });

      describe('Description', () => {
        const sentenceElement = () => wrapper.element.querySelector(`#${tile().attributes('aria-describedby').split(' ').pop()}`);

        it('describes the button by the group\'s sentence, which is an element with that text', () => {
          const id = tile().attributes('aria-describedby');
          expect(id).toMatch(/^dt-avatar-group-sr-text-\d+$/);
          expect(srText().attributes('id')).toBe(id);
          expect(sentenceElement().textContent).toBe(labeled('Person 1, Person 2, and Person 3'));
        });

        it('keeps the sentence in reading order, as text and as the description', () => {
          expect(srText().attributes('aria-hidden')).toBeUndefined();
          expect(srText().classes()).toContain('sr-only');
        });

        it('gives each group its own id', () => {
          const first = tile().attributes('aria-describedby');
          updateWrapper();
          expect(tile().attributes('aria-describedby')).not.toBe(first);
        });

        it('keeps a consumer\'s own aria-describedby, and adds the sentence after it', () => {
          mockProps = { total: 137, overflowInteractive: true, overflowButtonAttrs: { 'aria-describedby': 'my-help' } };
          updateWrapper();
          const [own, sentence, ...rest] = tile().attributes('aria-describedby').split(' ');
          expect(own).toBe('my-help');
          expect(sentence).toBe(srText().attributes('id'));
          expect(rest).toEqual([]);
        });

        it('keeps a consumer\'s own aria-describedby alone when the group has no sentence', () => {
          mockProps = { items: [], label: undefined, total: 10, overflowInteractive: true, overflowButtonAttrs: { 'aria-describedby': 'my-help' } };
          updateWrapper();
          expect(srText().exists()).toBe(false);
          expect(tile().attributes('aria-describedby')).toBe('my-help');
        });

        it('has no aria-describedby when there is no sentence to point at', () => {
          mockProps = { items: [], label: undefined, total: 10, overflowInteractive: true };
          updateWrapper();
          expect(tile().element.tagName).toBe('BUTTON');
          expect(tile().attributes('aria-describedby')).toBeUndefined();
        });

        it('points at the sentence with animate too', () => {
          mockProps = { total: 137, overflowInteractive: true, animate: true };
          updateWrapper();
          expect(tile().attributes('aria-describedby')).toBe(srText().attributes('id'));
        });
      });

      it('emits overflow-click with the hidden items first, then the event, like avatar-click', async () => {
        const list = people(6);
        mockProps = { items: list, overflowInteractive: true };
        updateWrapper();
        await tile().trigger('click');
        const [[hiddenItems, event, ...rest]] = wrapper.emitted('overflow-click');
        expect(hiddenItems).toEqual(list.slice(3));
        expect(event).toBeInstanceOf(Event);
        expect(rest).toEqual([]);
      });

      it('leaves an unnamed item out of the sentence and warns', () => {
        mockProps = { items: [person(1), { id: 'x' }], total: 10, overflowInteractive: true };
        updateWrapper();
        expect(srText().text()).toBe(labeled('Person 1'));
        expect(warned('An item has no name and is left out of the announcement')).toBe(true);
      });

      it('names the button "N people" when no avatar is shown', () => {
        mockProps = { items: people(12), max: 0, overflowInteractive: true };
        updateWrapper();
        expect(tile().attributes('aria-label')).toBe(`${fsi(12)} people`);
      });

      it('names the button by the compact count and "people" from 1,000 when no avatar is shown', () => {
        mockProps = { items: [], total: 1253, overflowInteractive: true };
        updateWrapper();
        expect(tile().attributes('aria-label')).toBe(`${fsi('1.2K')} people`);
      });

      it('says people when nobody shown has a name', () => {
        mockProps = { items: [{ id: 'a' }, { id: 'b' }], total: 10, overflowInteractive: true };
        updateWrapper();
        expect(srText().text()).toBe(labeled(`${fsi(2)} people`));
      });
    });

    describe('No aria-describedby when the tile is not a button', () => {
      it('has none on a tile that is not a button, with no sentence in the DOM', () => {
        mockProps = { total: 10 };
        updateWrapper();
        expect(tile().element.tagName).not.toBe('BUTTON');
        expect(tile().attributes('aria-describedby')).toBeUndefined();
        expect(srText().exists()).toBe(false);
      });

      it('ignores an aria-describedby in overflowButtonAttrs, which only applies to a button', () => {
        mockProps = { total: 10, overflowButtonAttrs: { 'aria-describedby': 'my-help' } };
        updateWrapper();
        expect(tile().attributes('aria-describedby')).toBeUndefined();
      });

      it('has none in a list (interactive), where the sentence is not rendered, even when the tile is a button', () => {
        mockProps = { total: 10, interactive: true, overflowInteractive: true, size: 400 };
        updateWrapper();
        expect(tile().element.tagName).toBe('BUTTON');
        expect(tile().attributes('aria-describedby')).toBeUndefined();
        expect(srText().exists()).toBe(false);
      });
    });

    it('does not emit overflow-click when the tile is not a button', async () => {
      mockProps = { total: 10 };
      updateWrapper();
      await tile().trigger('click');
      expect(wrapper.emitted('overflow-click')).toBeUndefined();
    });

    it('does not emit avatar-click when the group is not interactive', async () => {
      await avatars()[0].trigger('click');
      expect(wrapper.emitted('avatar-click')).toBeUndefined();
    });

    describe('Focus when the "+N" button goes', () => {
      let host;

      // Focus only exists in the document, so these groups are attached to it.
      const mountAttached = (props = {}, attrs = {}) => {
        wrapper.unmount();
        host = document.createElement('div');
        document.body.appendChild(host);
        wrapper = mount(DtAvatarGroup, {
          props: { ...baseProps, items: people(6), overflowInteractive: true, ...props },
          attrs,
          attachTo: host,
          global: { stubs: { 'transition-group': false } },
        });
      };

      afterEach(() => {
        wrapper.unmount();
        host.remove();
      });

      it('has no tabindex at rest, or while the "+N" button is focused', async () => {
        mountAttached();
        expect(root().attributes('tabindex')).toBeUndefined();
        tile().element.focus();
        await wrapper.setProps({ items: people(7) });
        expect(document.activeElement).toBe(tile().element);
        expect(root().attributes('tabindex')).toBeUndefined();
      });

      it('moves focus to the root when the count drops to nothing hidden', async () => {
        mountAttached();
        tile().element.focus();
        expect(document.activeElement).toBe(tile().element);
        await wrapper.setProps({ items: people(3) });
        expect(tile().exists()).toBe(false);
        expect(document.activeElement).toBe(root().element);
        expect(root().attributes('tabindex')).toBe('-1');
      });

      it('names the root when it takes focus, with the updated sentence', async () => {
        mountAttached();
        tile().element.focus();
        await wrapper.setProps({ items: people(3) });
        expect(document.activeElement).toBe(root().element);
        expect(root().attributes('role')).toBe('img');
        expect(root().attributes('aria-label')).toBe(labeled('Person 1, Person 2, and Person 3'));
      });

      it('names an interactive root by its label when it takes focus', async () => {
        mountAttached({ interactive: true, size: 400 });
        tile().element.focus();
        await wrapper.setProps({ items: people(3) });
        expect(document.activeElement).toBe(root().element);
        expect(root().attributes('role')).toBe('list');
        expect(root().attributes('aria-label')).toBe('Participants');
      });

      it('moves focus to the root when the tile stays but stops being a button', async () => {
        mountAttached();
        tile().element.focus();
        await wrapper.setProps({ overflowInteractive: false });
        expect(tile().element.tagName).toBe('DIV');
        expect(document.activeElement).toBe(root().element);
        expect(root().attributes('tabindex')).toBe('-1');
      });

      it('removes the tabindex again when focus leaves the root', async () => {
        mountAttached();
        tile().element.focus();
        await wrapper.setProps({ items: people(3) });
        expect(root().attributes('tabindex')).toBe('-1');
        root().element.blur();
        expect(root().attributes('tabindex')).toBeUndefined();
        expect(document.activeElement).not.toBe(root().element);
      });

      it('moves focus to the root of an animated group too', async () => {
        mountAttached({ animate: true });
        tile().element.focus();
        await wrapper.setProps({ items: people(3) });
        expect(document.activeElement).toBe(root().element);
        expect(root().attributes('tabindex')).toBe('-1');
      });

      it('leaves focus alone when it was not in the tile', async () => {
        mountAttached();
        const outside = document.createElement('button');
        host.appendChild(outside);
        outside.focus();
        await wrapper.setProps({ items: people(3) });
        expect(document.activeElement).toBe(outside);
        expect(root().attributes('tabindex')).toBeUndefined();
      });

      it('leaves a tabindex the consumer set on the root as it is', async () => {
        mountAttached({}, { tabindex: '0' });
        tile().element.focus();
        await wrapper.setProps({ items: people(3) });
        expect(document.activeElement).toBe(root().element);
        root().element.blur();
        expect(root().attributes('tabindex')).toBe('0');
      });

      it('keeps a tabindex the consumer sets after the root took focus', async () => {
        mountAttached();
        tile().element.focus();
        await wrapper.setProps({ items: people(3) });
        expect(root().attributes('tabindex')).toBe('-1');
        await wrapper.setProps({ tabindex: '0' });
        expect(root().attributes('tabindex')).toBe('0');
        root().element.blur();
        expect(root().attributes('tabindex')).toBe('0');
      });

      it('keeps a tabindex="-1" the consumer sets after the root took focus', async () => {
        mountAttached();
        tile().element.focus();
        await wrapper.setProps({ items: people(3) });
        await wrapper.setProps({ tabindex: '-1' });
        root().element.blur();
        expect(root().attributes('tabindex')).toBe('-1');
      });

      it('keeps its own tabindex through a re-render, and removes it on blur', async () => {
        mountAttached();
        tile().element.focus();
        await wrapper.setProps({ items: people(3) });
        await wrapper.setProps({ label: 'Attendees' });
        expect(root().attributes('aria-label')).toBe(labeled('Person 1, Person 2, and Person 3', 'Attendees'));
        expect(root().attributes('tabindex')).toBe('-1');
        expect(document.activeElement).toBe(root().element);
        root().element.blur();
        expect(root().attributes('tabindex')).toBeUndefined();
      });
    });

    describe('Focus when a focused avatar goes', () => {
      let host;

      // Focus only exists in the document, so these groups are attached to it.
      const mountAttached = (props = {}, slots = {}) => {
        wrapper.unmount();
        host = document.createElement('div');
        document.body.appendChild(host);
        wrapper = mount(DtAvatarGroup, {
          props: { ...baseProps, items: people(4), max: 5, interactive: true, ...props },
          slots,
          attachTo: host,
          global: { stubs: { 'transition-group': false } },
        });
      };

      // The avatar of the item at this index among the items not leaving.
      const avatarAt = (index) => items()
        .filter((item) => !item.classes().includes('d-avatar-group__item--leave-active'))[index]
        .find('[data-qa="dt-avatar"]');

      afterEach(() => {
        wrapper.unmount();
        host.remove();
      });

      it('moves focus to the avatar now at the same index when the focused person leaves items', async () => {
        mountAttached();
        avatarAt(1).element.focus();
        await wrapper.setProps({ items: [person(1), person(3), person(4)] });
        expect(document.activeElement).toBe(avatarAt(1).element);
        expect(avatarAt(1).text()).toBe('P3');
      });

      it('skips a disabled control with tabindex="0" and moves focus to the next valid target', async () => {
        mountAttached({}, {
          avatar: ({ item, avatarProps }) => (item.id === 'p3'
            ? h('button', { disabled: true, tabindex: 0 }, 'Disabled')
            : h(DtAvatar, avatarProps)),
        });
        avatarAt(1).element.focus();
        await wrapper.setProps({ items: [person(1), person(3), person(4)] });
        expect(document.activeElement).not.toBe(document.body);
        expect(document.activeElement).toBe(avatarAt(0).element);
      });

      it('moves focus to the avatar before it when the focused last avatar goes', async () => {
        mountAttached();
        avatarAt(3).element.focus();
        await wrapper.setProps({ items: people(3) });
        expect(document.activeElement).toBe(avatarAt(2).element);
      });

      it('moves focus to the avatar now at the same index when someone joining earlier pushes the focused person past max', async () => {
        mountAttached({ items: people(5), max: 3 });
        avatarAt(2).element.focus();
        await wrapper.setProps({ items: [person(0), ...people(5)] });
        expect(document.activeElement).not.toBe(document.body);
        expect(document.activeElement).toBe(avatarAt(2).element);
        expect(avatarAt(2).text()).toBe('P2');
      });

      it('moves focus to the avatar now at the same index in an animated group, while the focused one fades out', async () => {
        mountAttached({ animate: true });
        avatarAt(1).element.focus();
        await wrapper.setProps({ items: [person(1), person(3), person(4)] });
        expect(document.activeElement).toBe(avatarAt(1).element);
      });

      it('hands focus on to the right avatar, not the body, when the focused one leaves and becomes inert', async () => {
        mountAttached({ animate: true });
        avatarAt(1).element.focus();
        const leaver = avatarAt(1).element.closest('[data-qa="dt-avatar-group-item"]');
        await wrapper.setProps({ items: [person(1), person(3), person(4)] });
        expect(leaver.hasAttribute('inert')).toBe(true);
        expect(document.activeElement).not.toBe(document.body);
        expect(document.activeElement).toBe(avatarAt(1).element);
        expect(avatarAt(1).text()).toBe('P3');
      });

      it('leaves focus on an avatar that stays when someone else leaves', async () => {
        mountAttached();
        avatarAt(2).element.focus();
        await wrapper.setProps({ items: [person(2), person(3), person(4)] });
        expect(document.activeElement).toBe(avatarAt(1).element);
        expect(avatarAt(1).text()).toBe('P3');
      });

      it('moves focus to the root when interactive is turned off while an avatar has focus', async () => {
        mountAttached();
        avatarAt(0).element.focus();
        await wrapper.setProps({ interactive: false });
        expect(document.activeElement).toBe(root().element);
        expect(root().attributes('tabindex')).toBe('-1');
      });

      it('moves focus to the "+N" button when interactive is turned off with overflowInteractive', async () => {
        mountAttached({ items: people(6), max: 3, overflowInteractive: true });
        avatarAt(0).element.focus();
        await wrapper.setProps({ interactive: false });
        expect(document.activeElement).toBe(tile().element);
        expect(root().attributes('tabindex')).toBeUndefined();
      });

      it('keeps focus on the "+N" button when interactive is turned on while it has focus', async () => {
        mountAttached({ items: people(6), max: 3, interactive: false, overflowInteractive: true });
        tile().element.focus();
        await wrapper.setProps({ interactive: true });
        expect(document.activeElement).not.toBe(document.body);
        expect(document.activeElement).toBe(tile().element);
      });

      it('leaves focus alone when it was outside the group while items change', async () => {
        mountAttached();
        const outside = document.createElement('button');
        host.appendChild(outside);
        outside.focus();
        await wrapper.setProps({ items: people(2) });
        expect(document.activeElement).toBe(outside);
        expect(root().attributes('tabindex')).toBeUndefined();
      });
    });

    describe('Interactive (C)', () => {
      beforeEach(() => {
        mockProps = { total: 10, interactive: true, size: 400 };
        updateWrapper();
      });

      it('is a list named by the label', () => {
        expect(root().element.tagName).toBe('UL');
        expect(root().attributes('role')).toBe('list');
        expect(root().attributes('aria-label')).toBe('Participants');
        items().forEach((item) => expect(item.element.tagName).toBe('LI'));
      });

      it('makes every avatar a button named by itemName', () => {
        expect(avatars().map((avatar) => avatar.element.tagName)).toEqual(['BUTTON', 'BUTTON', 'BUTTON']);
        expect(avatars().map((avatar) => avatar.attributes('aria-label'))).toEqual(['Person 1', 'Person 2', 'Person 3']);
      });

      it('names the buttons with a custom itemName', () => {
        mockProps = {
          interactive: true,
          size: 400,
          items: [{ id: 'a', displayName: 'Ada Lovelace' }],
          itemName: (item) => item.displayName,
        };
        updateWrapper();
        expect(avatars()[0].attributes('aria-label')).toBe('Ada Lovelace');
      });

      it('emits avatar-click with the item, its index and the event', async () => {
        await avatars()[1].trigger('click');
        const [[item, index, event]] = wrapper.emitted('avatar-click');
        expect(item).toEqual(person(2));
        expect(index).toBe(1);
        expect(event).toBeInstanceOf(Event);
      });

      it('adds interactive, aria-label and onClick to avatarProps', async () => {
        let scope;
        mockSlots = {
          avatar: (data) => {
            if (data.index === 0) scope = data;
            return h(ContactAvatar, { contact: { displayName: data.item.name }, ...data.avatarProps });
          },
        };
        updateWrapper();
        expect(scope.avatarProps).toEqual(expect.objectContaining({
          interactive: true,
          'aria-label': 'Person 1',
          onClick: expect.any(Function),
        }));
        await avatars()[0].trigger('click');
        expect(wrapper.emitted('avatar-click')[0][0]).toEqual(person(1));
      });

      it('puts the tile last, hidden next to "N more"', () => {
        const listItems = root().element.children;
        expect(listItems[listItems.length - 1]).toBe(tileItem().element);
        expect(tileItem().element.tagName).toBe('LI');
        expect(tile().attributes('aria-hidden')).toBe('true');
        expect(srMore().text()).toBe(more(7));
      });

      it('says "N people" instead of "N more" when no avatar is shown', () => {
        mockProps = { items: people(4), max: 0, interactive: true, size: 400 };
        updateWrapper();
        expect(items()).toHaveLength(0);
        expect(srMore().text()).toBe(`${fsi(4)} people`);
      });

      it('makes the tile a button item with overflowInteractive', () => {
        mockProps = { total: 10, interactive: true, size: 400, overflowInteractive: true };
        updateWrapper();
        expect(tile().element.tagName).toBe('BUTTON');
        expect(tile().attributes('aria-label')).toBe(more(7));
        expect(tileItem().element.tagName).toBe('LI');
        expect(srMore().exists()).toBe(false);
      });

      it('keeps an unnamed item a button, without an empty name, and warns', () => {
        mockProps = { items: [person(1), { id: 'x' }], interactive: true, size: 400 };
        updateWrapper();
        expect(avatars()[1].element.tagName).toBe('BUTTON');
        expect(avatars()[1].attributes('aria-label')).toBeUndefined();
        expect(warned('An item has no name and is a button with no name')).toBe(true);
      });
    });

    describe.each([
      { structure: 'A', props: { total: 10 } },
      { structure: 'B', props: { total: 10, overflowInteractive: true } },
      { structure: 'C', props: { total: 10, interactive: true } },
      { structure: 'C with the "+N" button', props: { total: 10, interactive: true, overflowInteractive: true } },
    ])('In every structure ($structure)', ({ props }) => {
      beforeEach(() => {
        mockProps = { ...props, size: 400 };
        updateWrapper();
      });

      it('has nothing focusable inside role="img" or a hidden part', () => {
        const hiddenParts = root().element.querySelectorAll('[role="img"], [aria-hidden="true"]');
        const containers = root().attributes('role') === 'img' ? [root().element, ...hiddenParts] : [...hiddenParts];
        containers.forEach((container) => {
          expect(container.querySelector('button, a[href], input, select, textarea, [tabindex]')).toBeNull();
          expect(container.matches('button')).toBe(false);
        });
      });

      it('is not a live region and adds no tabindex', () => {
        expect(wrapper.html()).not.toContain('aria-live');
        expect(wrapper.html()).not.toContain('tabindex');
      });
    });

    describe('interactive with expandOnHover', () => {
      const expandClass = 'd-avatar-group--expand-on-hover';
      const warnedAboutBoth = () => warnSpy.mock.calls.filter(([message]) => String(message).includes('interactive and expandOnHover'));

      it('lets interactive win: the avatars are buttons that emit avatar-click, and the group does not expand', async () => {
        mockProps = { interactive: true, expandOnHover: true, size: 400, total: 10 };
        updateWrapper();
        expect(avatars().map((avatar) => avatar.element.tagName)).toEqual(['BUTTON', 'BUTTON', 'BUTTON']);
        expect(root().classes()).not.toContain(expandClass);
        await avatars()[0].trigger('click');
        expect(wrapper.emitted('avatar-click')).toHaveLength(1);
      });

      it('warns once, naming both props and saying expandOnHover is ignored', async () => {
        mockProps = { interactive: true, expandOnHover: true, size: 400 };
        updateWrapper();
        await wrapper.setProps({ items: people(2) });
        const calls = warnedAboutBoth();
        expect(calls).toHaveLength(1);
        expect(calls[0][0]).toContain('expandOnHover is ignored');
      });

      it('does not warn, and expands, with expandOnHover alone', () => {
        mockProps = { expandOnHover: true };
        updateWrapper();
        expect(root().classes()).toContain(expandClass);
        expect(warnedAboutBoth()).toHaveLength(0);
      });

      it('does not warn with interactive alone', () => {
        mockProps = { interactive: true, size: 400 };
        updateWrapper();
        expect(warnedAboutBoth()).toHaveLength(0);
      });

      it('still expands with overflowInteractive, and the tile is still a button', async () => {
        mockProps = { expandOnHover: true, overflowInteractive: true, total: 10, size: 400 };
        updateWrapper();
        expect(root().classes()).toContain(expandClass);
        expect(tile().element.tagName).toBe('BUTTON');
        expect(warnedAboutBoth()).toHaveLength(0);
        await tile().trigger('click');
        expect(wrapper.emitted('overflow-click')).toHaveLength(1);
      });

      it('keeps the "+N" button with interactive, expandOnHover and overflowInteractive, and does not expand', () => {
        mockProps = { interactive: true, expandOnHover: true, overflowInteractive: true, total: 10, size: 400 };
        updateWrapper();
        expect(root().classes()).not.toContain(expandClass);
        expect(tile().element.tagName).toBe('BUTTON');
        expect(warnedAboutBoth()).toHaveLength(1);
      });
    });

    describe('expandOnHover spreads from the avatars, not the tile', () => {
      const hoveredClass = 'd-avatar-group--avatar-hovered';

      beforeEach(() => {
        mockProps = { expandOnHover: true, overflowInteractive: true, total: 10, size: 400 };
        updateWrapper();
      });

      it('does not mark the group while the pointer has not been over an avatar', () => {
        expect(root().classes()).not.toContain(hoveredClass);
      });

      it('marks the group once the pointer is over a person\'s avatar', async () => {
        await items()[1].trigger('mouseover');
        expect(root().classes()).toContain(hoveredClass);
      });

      it('does not mark the group when the pointer enters on the "+N" tile', async () => {
        await tileItem().trigger('mouseover');
        await tile().trigger('mouseover');
        expect(root().classes()).not.toContain(hoveredClass);
      });

      it('does not mark the group when the pointer is over the group itself, between its items', async () => {
        await root().trigger('mouseover');
        expect(root().classes()).not.toContain(hoveredClass);
      });

      it('keeps the group marked as the pointer moves from an avatar onto the tile', async () => {
        await items()[2].trigger('mouseover');
        await tile().trigger('mouseover');
        expect(root().classes()).toContain(hoveredClass);
      });

      it('clears the mark when the pointer leaves the group, so entering on the tile later does not spread', async () => {
        await items()[0].trigger('mouseover');
        await root().trigger('mouseleave');
        expect(root().classes()).not.toContain(hoveredClass);
        await tile().trigger('mouseover');
        expect(root().classes()).not.toContain(hoveredClass);
      });

      it('keeps a consumer\'s own mouseleave listener', async () => {
        const onMouseleave = vi.fn();
        mockAttrs = { onMouseleave };
        updateWrapper();
        await items()[0].trigger('mouseover');
        await root().trigger('mouseleave');
        expect(onMouseleave).toHaveBeenCalledTimes(1);
        expect(root().classes()).not.toContain(hoveredClass);
      });

      it.each([
        { name: 'expandOnHover is off', props: { expandOnHover: false } },
        { name: 'interactive wins', props: { interactive: true } },
        { name: 'overlap is none', props: { overlap: 'none' } },
      ])('never marks the group when $name', async ({ props }) => {
        mockProps = { expandOnHover: true, overflowInteractive: true, total: 10, size: 400, ...props };
        updateWrapper();
        await items()[0].trigger('mouseover');
        expect(root().classes()).not.toContain(hoveredClass);
      });

      it('marks the group with animate too, where the root is a TransitionGroup', async () => {
        mockProps = { expandOnHover: true, animate: true, total: 10, size: 400 };
        updateWrapper();
        await items()[0].trigger('mouseover');
        expect(root().classes()).toContain(hoveredClass);
        await root().trigger('mouseleave');
        expect(root().classes()).not.toContain(hoveredClass);
      });
    });

    describe('expandOnHover with overlap none', () => {
      const expandClass = 'd-avatar-group--expand-on-hover';
      const warnedAboutNone = () => warnSpy.mock.calls.filter(([message]) => String(message).includes('expandOnHover has no effect'));

      it('does not expand, and warns once, saying why', async () => {
        mockProps = { overlap: 'none', expandOnHover: true, total: 10 };
        updateWrapper();
        expect(root().classes()).not.toContain(expandClass);
        expect(warnedAboutNone()).toHaveLength(1);
        expect(warnedAboutNone()[0][0]).toBe('[DtAvatarGroup] expandOnHover has no effect with overlap="none": the avatars don\'t overlap.');
        await wrapper.setProps({ label: 'Attendees' });
        expect(warnedAboutNone()).toHaveLength(1);
      });

      it('warns when overlap changes to none, and expands again when it changes back', async () => {
        mockProps = { expandOnHover: true, total: 10 };
        updateWrapper();
        expect(root().classes()).toContain(expandClass);
        expect(warnedAboutNone()).toHaveLength(0);
        await wrapper.setProps({ overlap: 'none' });
        expect(root().classes()).not.toContain(expandClass);
        expect(warnedAboutNone()).toHaveLength(1);
        await wrapper.setProps({ overlap: 'compact' });
        expect(root().classes()).toContain(expandClass);
      });

      it('does not warn with overlap none alone, and expands with the other overlaps', () => {
        mockProps = { overlap: 'none', total: 10 };
        updateWrapper();
        expect(warnedAboutNone()).toHaveLength(0);
        ['default', 'compact'].forEach((overlap) => {
          mockProps = { overlap, expandOnHover: true, total: 10 };
          updateWrapper();
          expect(root().classes()).toContain(expandClass);
          expect(warnedAboutNone()).toHaveLength(0);
        });
      });

      it('keeps the "+N" button a button, and still ignores expandOnHover', async () => {
        mockProps = { overlap: 'none', expandOnHover: true, overflowInteractive: true, total: 10, size: 300 };
        updateWrapper();
        expect(root().classes()).not.toContain(expandClass);
        expect(tile().element.tagName).toBe('BUTTON');
        await tile().trigger('click');
        expect(wrapper.emitted('overflow-click')).toHaveLength(1);
      });
    });

    describe('Target size', () => {
      it.each([
        { case: 'interactive at 250', size: 250, overlap: 'default', interactive: true, warns: true },
        { case: 'interactive at 300', size: 300, overlap: 'default', interactive: true, warns: false },
        { case: 'interactive at 300 compact', size: 300, overlap: 'compact', interactive: true, warns: true },
        { case: 'interactive at 400 compact', size: 400, overlap: 'compact', interactive: true, warns: false },
        { case: 'overflowInteractive at 200', size: 200, overlap: 'default', overflow: true, warns: false },
        { case: 'overflowInteractive at 150', size: 150, overlap: 'default', overflow: true, warns: true },
        { case: 'overflowInteractive at 150 compact', size: 150, overlap: 'compact', overflow: true, warns: true },
        { case: 'overflowInteractive at 200 compact', size: 200, overlap: 'compact', overflow: true, warns: false },
        { case: 'interactive and overflowInteractive at 250', size: 250, overlap: 'default', interactive: true, overflow: true, warns: true },
        { case: 'nothing focusable at 100', size: 100, overlap: 'default', warns: false },
        { case: 'interactive at 150 with no overlap (20px)', size: 150, overlap: 'none', interactive: true, warns: true },
        { case: 'interactive at 200 with no overlap (24px)', size: 200, overlap: 'none', interactive: true, warns: false },
        { case: 'interactive at 300 with no overlap', size: 300, overlap: 'none', interactive: true, warns: false },
        { case: 'overflowInteractive at 150 with no overlap', size: 150, overlap: 'none', overflow: true, warns: true },
        { case: 'overflowInteractive at 200 with no overlap', size: 200, overlap: 'none', overflow: true, warns: false },
        { case: 'nothing focusable at 100 with no overlap', size: 100, overlap: 'none', warns: false },
      ])('warns for $case: $warns', ({ size, overlap, interactive, overflow, warns }) => {
        mockProps = { size, overlap, total: 10, interactive: !!interactive, overflowInteractive: !!overflow };
        updateWrapper();
        expect(warned('needs size')).toBe(warns);
      });

      it.each([
        { overlap: 'default', size: 250, text: 'interactive needs size 300 or larger with overlap="default".' },
        { overlap: 'compact', size: 300, text: 'interactive needs size 400 or larger with overlap="compact".' },
        { overlap: 'none', size: 150, text: 'interactive needs size 200 or larger with overlap="none".' },
      ])('names the size and the overlap: $overlap', ({ overlap, size, text }) => {
        mockProps = { size, overlap, total: 10, interactive: true };
        updateWrapper();
        expect(warned(text)).toBe(true);
      });

      it('names the size for the "+N" button alone, whatever the overlap', () => {
        mockProps = { size: 150, overlap: 'compact', total: 10, overflowInteractive: true };
        updateWrapper();
        expect(warned('overflowInteractive needs size 200 or larger.')).toBe(true);
        expect(warned('overlap=')).toBe(false);
      });

      describe('By what renders', () => {
        const onlyTile = { max: 0, overlap: 'compact', interactive: true, overflowInteractive: true };

        it('uses the whole-target size when only the "+N" button renders: no warning at 200', () => {
          mockProps = { ...onlyTile, size: 200 };
          updateWrapper();
          expect(avatars()).toHaveLength(0);
          expect(tile().element.tagName).toBe('BUTTON');
          expect(warned('needs size')).toBe(false);
        });

        it('warns with the whole-target size when only the "+N" button renders at 150', () => {
          mockProps = { ...onlyTile, size: 150 };
          updateWrapper();
          expect(warned('needs size 200 or larger.')).toBe(true);
          expect(warned('size 400')).toBe(false);
        });

        it('keeps the size 400 warning for a compact group that renders avatar buttons', () => {
          mockProps = { overlap: 'compact', interactive: true, overflowInteractive: true, total: 10, size: 300 };
          updateWrapper();
          expect(warned('interactive needs size 400 or larger with overlap="compact"')).toBe(true);
        });

        it('does not warn when interactive is set but every avatar is hidden and the "+N" is no button', () => {
          mockProps = { max: 0, overlap: 'compact', interactive: true, size: 100 };
          updateWrapper();
          expect(avatars()).toHaveLength(0);
          expect(tile().exists()).toBe(true);
          expect(tile().element.tagName).not.toBe('BUTTON');
          expect(warned('needs size')).toBe(false);
        });

        it('does not warn when overflowInteractive is set but nothing is hidden', () => {
          mockProps = { max: 99, overlap: 'compact', overflowInteractive: true, size: 100 };
          updateWrapper();
          expect(avatars().length).toBeGreaterThan(0);
          expect(tile().exists()).toBe(false);
          avatars().forEach((avatar) => expect(avatar.element.tagName).not.toBe('BUTTON'));
          expect(warned('needs size')).toBe(false);
        });

        it('warns when the counts change to render avatar buttons', async () => {
          mockProps = { ...onlyTile, size: 300 };
          updateWrapper();
          expect(warned('needs size')).toBe(false);
          await wrapper.setProps({ max: 3 });
          expect(warned('interactive needs size 400 or larger with overlap="compact"')).toBe(true);
        });
      });
    });

    describe('Warning once per page', () => {
      const warnedAboutBoth = () => warnSpy.mock.calls.filter(([message]) => String(message).includes('interactive and expandOnHover'));

      it('logs the same warning once for two groups', () => {
        mockProps = { interactive: true, expandOnHover: true, size: 400 };
        updateWrapper();
        updateWrapper();
        expect(warnedAboutBoth()).toHaveLength(1);
      });

      it('still logs a different problem for another group', () => {
        mockProps = { interactive: true, expandOnHover: true, size: 400 };
        updateWrapper();
        mockProps = { expandOnHover: true, overlap: 'none' };
        updateWrapper();
        expect(warnedAboutBoth()).toHaveLength(1);
        expect(warned('expandOnHover has no effect')).toBe(true);
      });
    });
  });

  describe('Animation Tests', () => {
    it('renders a TransitionGroup only when animate is set', () => {
      expect(wrapper.findComponent(TransitionGroup).exists()).toBe(false);
      mockProps = { animate: true };
      updateWrapper();
      expect(wrapper.findComponent(TransitionGroup).exists()).toBe(true);
    });

    it('animates by default, and not with animate set to false', () => {
      const mountWith = (props) => mount(DtAvatarGroup, {
        props: { label: 'Participants', items: people(3), ...props },
        global: { stubs: { 'transition-group': false } },
      });
      expect(DtAvatarGroup.props.animate.default).toBe(true);
      const byDefault = mountWith({});
      expect(byDefault.findComponent(TransitionGroup).exists()).toBe(true);
      expect(byDefault.classes()).toContain('d-avatar-group--animate');
      const off = mountWith({ animate: false });
      expect(off.findComponent(TransitionGroup).exists()).toBe(false);
      expect(off.classes()).not.toContain('d-avatar-group--animate');
      expect(mountWith({ animate: false, items: [] }).find('[data-qa="dt-avatar-group"]').exists()).toBe(false);
    });

    it('does not animate the first render by default', () => {
      const group = mount(DtAvatarGroup, {
        props: { label: 'Participants', items: people(3) },
        global: { stubs: { 'transition-group': false } },
      });
      group.findAll('[data-qa="dt-avatar-group-item"]').forEach((item) => {
        expect(item.classes()).not.toContain('d-avatar-group__item--enter-active');
      });
    });

    it('keeps the root element, its name and classes when animated', () => {
      mockProps = { animate: true, total: 10 };
      updateWrapper();
      expect(root().element.tagName).toBe('DIV');
      expect(root().classes()).toContain('d-avatar-group');
      expect(root().attributes('role')).toBe('img');
      expect(items()).toHaveLength(3);
    });

    it('renders the list as the TransitionGroup tag when animated', () => {
      mockProps = { interactive: true, animate: true };
      updateWrapper();
      expect(root().element.tagName).toBe('UL');
      expect(root().attributes('role')).toBe('list');
    });

    it('pins leaving avatars, then removes them', async () => {
      mockProps = { animate: true };
      updateWrapper();
      await wrapper.setProps({ max: 1, total: 5 });
      expect(tileText().text()).toBe('+4');
      const leaving = items().slice(1);
      leaving.forEach((item) => {
        expect(item.classes()).toContain('d-avatar-group__item--leave-active');
        expect(item.element.style.getPropertyValue('inset-inline-start')).toBe('0px');
      });
      await vi.waitFor(() => expect(items()).toHaveLength(1));
    });

    it('makes a leaving item inert while it fades, and no other', async () => {
      const list = people(3);
      mockProps = { animate: true, items: list };
      updateWrapper();
      items().forEach((item) => expect(item.attributes('inert')).toBeUndefined());
      await wrapper.setProps({ items: [list[0], list[2]] });
      const leaving = items().filter((item) => item.classes().includes('d-avatar-group__item--leave-active'));
      expect(leaving).toHaveLength(1);
      expect(leaving[0].attributes('inert')).toBeDefined();
      items().filter((item) => item !== leaving[0] && !item.classes().includes('d-avatar-group__item--leave-active'))
        .forEach((item) => expect(item.attributes('inert')).toBeUndefined());
    });

    it('does not make an item that joins again while its old one fades inert', async () => {
      const list = people(3);
      mockProps = { animate: true, items: list };
      updateWrapper();
      await wrapper.setProps({ items: [list[0], list[2]] });
      await wrapper.setProps({ items: list });
      const shown = items().filter((item) => !item.classes().includes('d-avatar-group__item--leave-active'));
      expect(shown).toHaveLength(3);
      shown.forEach((item) => expect(item.attributes('inert')).toBeUndefined());
    });

    it('keys leaving avatars by itemKey: only the removed item leaves', async () => {
      const list = people(3);
      mockProps = { animate: true, items: list };
      updateWrapper();
      const [first, , third] = items().map((item) => item.element);
      await wrapper.setProps({ items: [list[0], list[2]] });
      const leaving = items().filter((item) => item.classes().includes('d-avatar-group__item--leave-active'));
      expect(leaving).toHaveLength(1);
      expect(leaving[0].text()).toBe('P2');
      await vi.waitFor(() => expect(items()).toHaveLength(2));
      expect(items().map((item) => item.element)).toEqual([first, third]);
    });

    it('does not animate the first render', () => {
      mockProps = { animate: true };
      updateWrapper();
      items().forEach((item) => expect(item.classes()).not.toContain('d-avatar-group__item--enter-active'));
    });

    describe('Pinning leaving items', () => {
      const LEAVING = 'd-avatar-group__item--leave-active';
      const inset = (item) => item.element.style.getPropertyValue('inset-inline-start');

      // jsdom lays nothing out. Each item is 24px after the one before it among the items still
      // in the flow, so an item that leaves moves the ones after it, as in a browser.
      const stubLayout = () => vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function () {
        const parent = this.parentElement;
        if (!parent) return 0;
        const inFlow = Array.from(parent.children).filter((el) => !el.classList.contains(LEAVING));
        return Math.max(inFlow.indexOf(this), 0) * 24;
      });

      it('pins each item that leaves in one update where it was before the update', async () => {
        const list = people(6);
        mockProps = { animate: true, items: list, max: 4 };
        updateWrapper();
        stubLayout();
        // The third person and the "+N" tile both leave: 5 people and max 4 shows all five.
        await wrapper.setProps({ items: list.filter((_, index) => index !== 2) });
        const third = items().find((item) => item.text() === 'P3');
        expect(third.classes()).toContain(LEAVING);
        expect(inset(third)).toBe('48px');
        expect(tileItem().classes()).toContain(LEAVING);
        // Read once the third had left the flow, the tile would be pinned at 72px.
        expect(inset(tileItem())).toBe('96px');
      });

      it('reads the layout before an update only with animate', async () => {
        const offsetLeft = stubLayout();
        await wrapper.setProps({ items: people(2) });
        expect(offsetLeft).not.toHaveBeenCalled();
      });

      describe('A group that moves as it narrows', () => {
        // The group is centred in 300px, so it moves by half of every 24px it loses. A leaving item is
        // on screen where its pin puts it in the group; the others are where their layout puts them.
        function screenBox () {
          if (!this.classList.contains('d-avatar-group__item')) return new DOMRect(0, 0, 0, 0);
          const inFlow = Array.from(this.parentElement.children).filter((el) => !el.classList.contains(LEAVING));
          const groupLeft = (300 - inFlow.length * 24) / 2;
          const left = this.classList.contains(LEAVING)
            ? parseFloat(this.style.getPropertyValue('inset-inline-start'))
            : inFlow.indexOf(this) * 24;
          return new DOMRect(groupLeft + left, 10, 32, 32);
        }
        const itemOf = (name) => items().find((item) => item.text() === name);

        beforeEach(() => {
          mockProps = { animate: true, items: people(5), max: 5 };
          updateWrapper();
          stubLayout();
          vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(screenBox);
        });

        it('holds a leaving item where it was on screen, not where the group moved it', async () => {
          await wrapper.setProps({ items: people(5).filter((_, index) => index !== 2) });
          // Pinned at 48px, it moved right with the group by 12px (half of 24): 36px puts it back.
          expect(itemOf('P3').classes()).toContain(LEAVING);
          expect(inset(itemOf('P3'))).toBe('36px');
          expect(itemOf('P3').element.style.getPropertyValue('inset-block-start')).toBe('0px');
          expect(itemOf('P3').element.getBoundingClientRect().left).toBe(138);
        });

        it('holds an item that is still fading when a later update moves the group again', async () => {
          const list = people(5);
          await wrapper.setProps({ items: list.filter((_, index) => index !== 2) });
          await wrapper.setProps({ items: list.filter((_, index) => index !== 2 && index !== 0) });
          expect(itemOf('P3').classes()).toContain(LEAVING);
          expect(itemOf('P1').classes()).toContain(LEAVING);
          expect(itemOf('P3').element.getBoundingClientRect().left).toBe(138);
          expect(itemOf('P1').element.getBoundingClientRect().left).toBe(102);
          expect(inset(itemOf('P3'))).toBe('24px');
          expect(inset(itemOf('P1'))).toBe('-12px');
        });

        it('reads where every leaving item is before it moves any of them', async () => {
          const log = [];
          HTMLElement.prototype.getBoundingClientRect.mockImplementation(function () {
            if (this.classList.contains('d-avatar-group__item')) log.push('read');
            return screenBox.call(this);
          });
          const write = CSSStyleDeclaration.prototype.setProperty;
          vi.spyOn(CSSStyleDeclaration.prototype, 'setProperty').mockImplementation(function (name, ...rest) {
            if (name.startsWith('inset-')) log.push('write');
            return write.call(this, name, ...rest);
          });
          await wrapper.setProps({ items: people(5).filter((_, index) => index !== 1 && index !== 3) });
          const runs = log.filter((op, index) => op !== log[index - 1]);
          // Measured before the update, pinned as they leave, then all read, then all corrected.
          expect(runs).toEqual(['read', 'write', 'read', 'write']);
          expect(itemOf('P2').element.getBoundingClientRect().left).toBe(90 + 24);
          expect(itemOf('P4').element.getBoundingClientRect().left).toBe(90 + 72);
        });
      });

      describe('A leaving item\'s spread', () => {
        it('holds the spread and index it had, so its translate does not change while it fades', async () => {
          mockProps = { animate: true, items: people(5), max: 5, expandOnHover: true };
          updateWrapper();
          // jsdom has no stylesheet to inherit the root's spread from: the items report it as spread.
          const computed = window.getComputedStyle;
          vi.spyOn(window, 'getComputedStyle').mockImplementation((el, ...rest) => {
            const style = computed(el, ...rest);
            if (!el.classList.contains('d-avatar-group__item')) return style;
            const values = { '--avatar-group-spread': '0.75', '--avatar-group-item-index': '2.5' };
            return new Proxy(style, {
              get: (target, key) => (key === 'getPropertyValue'
                ? (name) => values[name] ?? target.getPropertyValue(name)
                : Reflect.get(target, key)),
            });
          });
          await wrapper.setProps({ items: people(5).filter((_, index) => index !== 2) });
          const leaving = items().find((item) => item.classes().includes(LEAVING));
          expect(leaving.element.style.getPropertyValue('--avatar-group-spread')).toBe('0.75');
          expect(leaving.element.style.getPropertyValue('--avatar-group-item-index')).toBe('2.5');
          // The others keep following the group's spread, and their own index.
          items().filter((item) => item.element !== leaving.element).forEach((item) => {
            expect(item.element.style.getPropertyValue('--avatar-group-spread')).toBe('');
          });
        });
      });

      describe('pinLeavingItem', () => {
        const before = { offsetLeft: 24, offsetTop: 4, offsetWidth: 32, parentWidth: 120, rtl: false };
        let el;

        beforeEach(() => {
          el = document.createElement('span');
          document.body.appendChild(el);
        });

        afterEach(() => el.remove());

        it('pins by the position it was given, not the layout now', () => {
          vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockReturnValue(99);
          pinLeavingItem(el, false, before);
          expect(el.style.getPropertyValue('inset-inline-start')).toBe('24px');
          expect(el.style.getPropertyValue('inset-block-start')).toBe('4px');
        });

        it('measures from the inline end in RTL, with the widths and direction it was given', () => {
          const pin = pinLeavingItem(el, false, { ...before, rtl: true });
          expect(el.style.getPropertyValue('inset-inline-start')).toBe('64px');
          expect(pin).toEqual({ inlineStart: 64, blockStart: 4, rtl: true });
        });

        it('reads nothing when given a position', () => {
          const computed = vi.spyOn(window, 'getComputedStyle');
          const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect');
          pinLeavingItem(el, false, before);
          expect(computed).not.toHaveBeenCalled();
          expect(rect).not.toHaveBeenCalled();
        });

        it('reads the layout now when given no position', () => {
          vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockReturnValue(40);
          pinLeavingItem(el, false);
          expect(el.style.getPropertyValue('inset-inline-start')).toBe('40px');
        });

        it('sets the spread inputs it was given on the item', () => {
          const spreadInputs = { '--avatar-group-spread': '0.4', '--avatar-group-item-index': '3' };
          pinLeavingItem(el, false, { ...before, spreadInputs });
          expect(el.style.getPropertyValue('--avatar-group-spread')).toBe('0.4');
          expect(el.style.getPropertyValue('--avatar-group-item-index')).toBe('3');
        });

        it('sets no spread input that was unset', () => {
          pinLeavingItem(el, false, { ...before, spreadInputs: { '--avatar-group-spread': '' } });
          expect(el.getAttribute('style')).not.toContain('--avatar-group-spread');
        });
      });

      describe('measureItem', () => {
        it('reads the item\'s place on screen, its direction and its spread inputs', () => {
          const el = document.createElement('span');
          el.style.direction = 'rtl';
          el.style.setProperty('--avatar-group-item-index', '2');
          document.body.appendChild(el);
          vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(new DOMRect(12.5, 3, 32, 32));
          const measured = measureItem(el);
          expect(measured).toMatchObject({ left: 12.5, top: 3, rtl: true });
          expect(measured.spreadInputs['--avatar-group-item-index']).toBe('2');
          expect(Object.keys(measured.spreadInputs)).toEqual(['--avatar-group-spread', '--avatar-group-item-index']);
          el.remove();
        });
      });

      describe('correctPin', () => {
        const pin = { inlineStart: 48, blockStart: 0, rtl: false };
        const rtlPin = { ...pin, rtl: true };
        const was = { left: 138, top: 10 };
        const at = (left, top = 10) => ({ left, top });

        it('returns the same pin when the item has not moved, so nothing is written', () => {
          expect(correctPin(pin, was, at(138))).toBe(pin);
          expect(correctPin(rtlPin, was, at(138))).toBe(rtlPin);
        });

        it('moves the pin back by as far as the item moved on screen, in LTR', () => {
          expect(correctPin(pin, was, at(150.5))).toEqual({ inlineStart: 35.5, blockStart: 0, rtl: false });
          expect(correctPin(pin, was, at(126))).toEqual({ inlineStart: 60, blockStart: 0, rtl: false });
        });

        it('flips the inline correction in RTL, where the inline start is the right edge', () => {
          expect(correctPin(rtlPin, was, at(150))).toEqual({ inlineStart: 60, blockStart: 0, rtl: true });
          expect(correctPin(rtlPin, was, at(123))).toEqual({ inlineStart: 33, blockStart: 0, rtl: true });
        });

        it('corrects the block start the same way in either direction', () => {
          expect(correctPin(pin, was, at(138, 14))).toEqual({ inlineStart: 48, blockStart: -4, rtl: false });
          expect(correctPin(rtlPin, was, at(138, 7))).toEqual({ inlineStart: 48, blockStart: 3, rtl: true });
        });
      });
    });

    describe('Ending a leave', () => {
      const LEAVING = 'd-avatar-group__item--leave-active';
      const leaving = () => items().filter((item) => item.classes().includes(LEAVING));
      // Vue adds leave-to two frames after onLeave; a third lets the hook run after it.
      const frames = () => new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
      // A CSS transition whose finished promise the test settles.
      const transition = (transitionProperty = 'opacity') => {
        const controls = { transitionProperty };
        controls.finished = new Promise((resolve, reject) => Object.assign(controls, { resolve, reject }));
        controls.finished.catch(() => {});
        return controls;
      };
      let running;
      let readWithLeaveTo;

      beforeEach(() => {
        running = [];
        readWithLeaveTo = [];
        // jsdom has no Web Animations API: each leaving item reports the transitions in running.
        HTMLElement.prototype.getAnimations = function () {
          // Earlier tests' groups may still have leaves pending: only this group's are counted.
          if (root().element.contains(this)) {
            readWithLeaveTo.push(this.classList.contains('d-avatar-group__item--leave-to'));
          }
          return running;
        };
        mockProps = { animate: true, items: people(3) };
        updateWrapper();
      });

      afterEach(() => {
        delete HTMLElement.prototype.getAnimations;
      });

      it('removes a leaving item once its own transitions have finished, and not before', async () => {
        const fade = transition();
        const move = transition('transform');
        // A CSS animation, not a transition: not waited for.
        running = [fade, move, { animationName: 'spin', finished: new Promise(() => {}) }];
        await wrapper.setProps({ items: people(2) });
        await frames();
        // jsdom computes no transition, so Vue's own end detection would have removed it by now.
        expect(leaving()).toHaveLength(1);
        expect(readWithLeaveTo).toEqual([true]);
        fade.resolve();
        await frames();
        expect(leaving()).toHaveLength(1);
        move.resolve();
        await vi.waitFor(() => expect(items()).toHaveLength(2));
        expect(leaving()).toHaveLength(0);
      });

      it('removes it at once when it has no transition running', async () => {
        await wrapper.setProps({ items: people(2) });
        expect(leaving()).toHaveLength(1);
        await frames();
        expect(items()).toHaveLength(2);
      });

      it('still removes it when its transition is cancelled', async () => {
        const fade = transition();
        running = [fade];
        await wrapper.setProps({ items: people(2) });
        await frames();
        expect(leaving()).toHaveLength(1);
        fade.reject(new DOMException('Cancelled', 'AbortError'));
        await vi.waitFor(() => expect(items()).toHaveLength(2));
      });

      it('lets a person who comes back while leaving join again, and ends the old leave harmlessly', async () => {
        const fade = transition();
        running = [fade];
        await wrapper.setProps({ items: people(2) });
        await frames();
        const old = leaving()[0].element;
        await wrapper.setProps({ items: people(3) });
        // Vue removes the leaving element at once and mounts a new one for the person.
        expect(old.isConnected).toBe(false);
        expect(items()).toHaveLength(3);
        expect(leaving()).toHaveLength(0);
        fade.resolve();
        await frames();
        expect(items()).toHaveLength(3);
        expect(items()[2].text()).toBe('P3');
        expect(leaving()).toHaveLength(0);
      });

      it('ends a leave cleanly when the group unmounts mid-leave', async () => {
        const host = document.createElement('div');
        document.body.appendChild(host);
        wrapper.unmount();
        wrapper = mount(DtAvatarGroup, {
          props: { ...baseProps, items: people(3), animate: true },
          attachTo: host,
          global: { stubs: { 'transition-group': false } },
        });
        const unhandled = [];
        const onUnhandled = (reason) => unhandled.push(reason);
        process.on('unhandledRejection', onUnhandled);
        try {
          const fade = transition();
          running = [fade];
          await wrapper.setProps({ items: people(2) });
          await frames();
          // Mid-leave: the leaver is in the document, still held by its running fade.
          expect(leaving()).toHaveLength(1);
          expect(host.querySelectorAll(`.${LEAVING}`)).toHaveLength(1);
          const old = leaving()[0].element;
          wrapper.unmount();
          // Detached, the browser cancels the item's transitions.
          fade.reject(new DOMException('Cancelled', 'AbortError'));
          await frames();
          expect(old.isConnected).toBe(false);
          // The leave ended: done removed the leaver from the old root.
          expect(old.parentNode).toBeNull();
          expect(document.querySelector(`.${LEAVING}`)).toBeNull();
          expect(host.querySelector('[data-qa="dt-avatar-group-item"]')).toBeNull();
          // Let a rejection that nothing handles surface.
          await new Promise((resolve) => setTimeout(resolve, 0));
          expect(unhandled).toEqual([]);
        } finally {
          process.off('unhandledRejection', onUnhandled);
          host.remove();
        }
      });
    });

    describe('whenOwnTransitionsEnd without the Web Animations API', () => {
      let el;

      beforeEach(() => {
        vi.useFakeTimers();
        el = document.createElement('span');
        document.body.appendChild(el);
      });

      afterEach(() => {
        el.remove();
        vi.useRealTimers();
      });

      it('ends after the longest duration plus delay, plus 1ms', () => {
        el.style.setProperty('transition-duration', '0.2s, 0.1s');
        el.style.setProperty('transition-delay', '0.05s');
        const end = vi.fn();
        whenOwnTransitionsEnd(el, end);
        vi.advanceTimersByTime(250);
        expect(end).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1);
        expect(end).toHaveBeenCalledTimes(1);
      });

      it('ends on the item\'s own transitionend for each property, not a descendant\'s, and once', () => {
        el.style.setProperty('transition-duration', '0.2s, 0.2s');
        const child = el.appendChild(document.createElement('span'));
        const end = vi.fn();
        whenOwnTransitionsEnd(el, end);
        child.dispatchEvent(new Event('transitionend', { bubbles: true }));
        el.dispatchEvent(new Event('transitionend'));
        expect(end).not.toHaveBeenCalled();
        el.dispatchEvent(new Event('transitionend'));
        expect(end).toHaveBeenCalledTimes(1);
        vi.advanceTimersByTime(1000);
        el.dispatchEvent(new Event('transitionend'));
        expect(end).toHaveBeenCalledTimes(1);
      });

      it('ends at once with no duration', () => {
        const end = vi.fn();
        whenOwnTransitionsEnd(el, end);
        expect(end).toHaveBeenCalledTimes(1);
      });
    });

    describe('With nobody to show', () => {
      const focusableIn = () => root().element.querySelectorAll('a, button, input, select, textarea, [tabindex]');

      it('keeps the root mounted when animate is set, empty and with no role, name, text or focusable content', () => {
        mockProps = { animate: true, items: [], overflowInteractive: true };
        updateWrapper();
        expect(root().exists()).toBe(true);
        expect(root().classes()).toContain('d-avatar-group');
        expect(root().attributes('role')).toBeUndefined();
        expect(root().attributes('aria-label')).toBeUndefined();
        expect(root().attributes('aria-labelledby')).toBeUndefined();
        expect(root().text()).toBe('');
        expect(items()).toHaveLength(0);
        expect(tile().exists()).toBe(false);
        expect(srText().exists()).toBe(false);
        expect(srMore().exists()).toBe(false);
        expect(focusableIn()).toHaveLength(0);
      });

      it('keeps an interactive root empty and unnamed too: a list with no role', () => {
        mockProps = { animate: true, items: [], interactive: true };
        updateWrapper();
        expect(root().element.tagName).toBe('UL');
        expect(root().attributes('role')).toBeUndefined();
        expect(root().attributes('aria-label')).toBeUndefined();
        expect(focusableIn()).toHaveLength(0);
      });

      it('does not render the root without animate, as before', () => {
        mockProps = { items: [] };
        updateWrapper();
        expect(root().exists()).toBe(false);
        mockProps = { items: [], overflowInteractive: true, interactive: true };
        updateWrapper();
        expect(root().exists()).toBe(false);
      });

      it('names the root again once somebody joins, and animates the first one in', async () => {
        mockProps = { animate: true, items: [] };
        updateWrapper();
        const rootElement = root().element;
        await wrapper.setProps({ items: people(1) });
        expect(root().element).toBe(rootElement);
        expect(root().attributes('role')).toBe('img');
        expect(root().attributes('aria-label')).toBe(labeled('Person 1'));
        expect(items()).toHaveLength(1);
        expect(items()[0].classes()).toContain('d-avatar-group__item--enter-active');
      });

      it('keeps the root when the last person leaves, which fades out unread', async () => {
        mockProps = { animate: true, items: people(1) };
        updateWrapper();
        const rootElement = root().element;
        await wrapper.setProps({ items: [] });
        expect(root().element).toBe(rootElement);
        expect(root().attributes('role')).toBeUndefined();
        expect(root().attributes('aria-label')).toBeUndefined();
        expect(items()[0].classes()).toContain('d-avatar-group__item--leave-active');
        expect(items()[0].attributes('aria-hidden')).toBe('true');
        await vi.waitFor(() => expect(items()).toHaveLength(0));
        expect(root().exists()).toBe(true);
      });

      it('does not hide a leaving avatar from screen readers while others remain', async () => {
        mockProps = { animate: true, items: people(2) };
        updateWrapper();
        await wrapper.setProps({ items: people(1) });
        const leaving = items().filter((item) => item.classes().includes('d-avatar-group__item--leave-active'));
        expect(leaving).toHaveLength(1);
        expect(leaving[0].attributes('aria-hidden')).toBeUndefined();
      });

      it('does not take focus at 0 people when the "+N" button went with it', async () => {
        const host = document.createElement('div');
        document.body.appendChild(host);
        wrapper.unmount();
        wrapper = mount(DtAvatarGroup, {
          props: { ...baseProps, items: [], total: 12, animate: true, overflowInteractive: true },
          attachTo: host,
          global: { stubs: { 'transition-group': false } },
        });
        tile().element.focus();
        await wrapper.setProps({ total: 0 });
        expect(root().attributes('tabindex')).toBeUndefined();
        expect(document.activeElement).not.toBe(root().element);
        wrapper.unmount();
        host.remove();
      });
    });
  });
});

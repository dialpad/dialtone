import { mount } from '@vue/test-utils';
import { Comment, Fragment, TransitionGroup, h } from 'vue';
import { LocaleManager, RawBundleSource, MemoryStorageWrapper } from '@dialpad/i18n';
import { DialtoneLocalization } from '@/localization';
import enUS from '@/localization/en-US.ftl?raw';
import { DtAvatar } from '@/components/Avatar';
import DtAvatarStack from './AvatarStack.vue';

// @dialpad/i18n wraps each placeable in Unicode isolation marks.
const fsi = (text) => `⁨${text}⁩`;
const more = (count) => `${fsi(count)} more`;
const labelled = (names, label = 'Participants') => `${fsi(label)}: ${fsi(names)}`;

const person = (index, extra = {}) => h(DtAvatar, { key: `p${index}`, fullName: `Person ${index}`, ...extra });
const people = (count, extra = {}) => Array.from({ length: count }, (_, i) => person(i + 1, extra));

const baseProps = { label: 'Participants' };
const baseAttrs = {};

let mockProps = {};
let mockAttrs = {};
let mockSlots = {};
let mockChildren = null;

describe('DtAvatarStack Tests', () => {
  let wrapper;
  let warnSpy;

  const updateWrapper = () => {
    wrapper = mount(DtAvatarStack, {
      props: { ...baseProps, ...mockProps },
      attrs: { ...baseAttrs, ...mockAttrs },
      slots: { default: () => mockChildren ?? people(3), ...mockSlots },
      global: { stubs: { 'transition-group': false } },
    });
  };

  const root = () => wrapper.find('[data-qa="dt-avatar-stack"]');
  const items = () => wrapper.findAll('[data-qa="dt-avatar-stack-item"]');
  const avatars = () => wrapper.findAll('[data-qa="dt-avatar"]');
  const tile = () => wrapper.find('[data-qa="dt-avatar-stack-overflow"]');
  const tileItem = () => wrapper.find('[data-qa="dt-avatar-stack-overflow-item"]');
  const tileText = () => wrapper.find('[data-qa="dt-avatar-stack-overflow-text"]');
  const srText = () => wrapper.find('[data-qa="dt-avatar-stack-sr-text"]');
  const canvasOf = (avatar) => avatar.element.firstElementChild;
  const warned = (text) => warnSpy.mock.calls.some(([message]) => String(message).includes(text));

  beforeEach(() => {
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    updateWrapper();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    mockProps = {};
    mockAttrs = {};
    mockSlots = {};
    mockChildren = null;
  });

  describe('Presentation Tests', () => {
    it('renders the root with its avatars in the given order', () => {
      mockChildren = [h(DtAvatar, { key: 'z', fullName: 'Zed Young' }), h(DtAvatar, { key: 'a', fullName: 'Amy Brown' })];
      updateWrapper();
      expect(root().exists()).toBe(true);
      expect(avatars().map((avatar) => avatar.text())).toEqual(['ZY', 'AB']);
      expect(items()).toHaveLength(2);
    });

    it('binds attrs to the root', () => {
      mockAttrs = { class: 'my-stack', 'data-test': 'x' };
      updateWrapper();
      expect(root().classes()).toEqual(expect.arrayContaining(['d-avatar-stack', 'my-stack']));
      expect(root().attributes('data-test')).toBe('x');
    });

    it('sets the spacing and expand classes on the root', () => {
      mockProps = { spacing: 'compact', expandOnHover: true };
      updateWrapper();
      expect(root().classes()).toEqual(expect.arrayContaining(['d-avatar-stack--compact', 'd-avatar-stack--expand-on-hover']));
    });

    describe('Counting', () => {
      it.each([
        { case: 'more children than max', count: 5, props: {}, shown: 3, tile: '+2' },
        { case: 'never "+1": one hidden avatar shows instead', count: 4, props: {}, shown: 4, tile: null },
        { case: 'max 0', count: 3, props: { max: 0 }, shown: 0, tile: '+3' },
        { case: 'max 0 with one child', count: 1, props: { max: 0 }, shown: 1, tile: null },
        { case: 'total above the children', count: 3, props: { total: 137 }, shown: 3, tile: '+134' },
        { case: '"+1" when the hidden person has no avatar', count: 3, props: { total: 4 }, shown: 3, tile: '+1' },
        { case: 'total below the children uses the children', count: 4, props: { total: 2, max: 2 }, shown: 2, tile: '+2' },
        { case: 'an invalid max uses the default', count: 5, props: { max: -1 }, shown: 3, tile: '+2' },
        { case: 'a fractional max uses the default', count: 5, props: { max: 2.5 }, shown: 3, tile: '+2' },
        { case: 'an invalid total is ignored', count: 3, props: { total: 7.5 }, shown: 3, tile: null },
      ])('$case', ({ count, props, shown, tile: expectedTile }) => {
        mockChildren = people(count);
        mockProps = props;
        updateWrapper();
        expect(items()).toHaveLength(shown);
        if (expectedTile) {
          expect(tileText().text()).toBe(expectedTile);
        } else {
          expect(tile().exists()).toBe(false);
        }
      });

      it('warns when total is below the number of children', () => {
        mockChildren = people(4);
        mockProps = { total: 2 };
        updateWrapper();
        expect(warned('total (2) is below the number of DtAvatar children (4)')).toBe(true);
      });

      it('renders nothing when there is nobody', () => {
        mockChildren = [];
        updateWrapper();
        expect(root().exists()).toBe(false);
      });

      it('renders the tile alone when there are no children but a total', () => {
        mockChildren = [];
        mockProps = { total: 5 };
        updateWrapper();
        expect(items()).toHaveLength(0);
        expect(tileText().text()).toBe('+5');
        expect(root().attributes('aria-label')).toBe(labelled(`${fsi(5)} people`));
      });
    });

    describe('Children', () => {
      it('flattens v-for fragments and keeps keys from two lists apart', async () => {
        mockChildren = [
          h(Fragment, null, [person(1, { key: 'a' }), person(2, { key: 'b' })]),
          h(Fragment, null, [person(3, { key: 'a' }), person(4, { key: 'b' })]),
        ];
        mockProps = { max: 4 };
        updateWrapper();
        // Vue reports duplicate keys when it patches, so re-render once.
        await wrapper.setProps({ size: 400 });
        expect(items()).toHaveLength(4);
        expect(warned('Duplicate keys')).toBe(false);
      });

      it('skips comments and text without warning', () => {
        mockChildren = [h(Comment, 'comment'), 'some text', ...people(2)];
        updateWrapper();
        expect(items()).toHaveLength(2);
        expect(warned('other elements are dropped')).toBe(false);
      });

      it('drops other elements with a warning', () => {
        mockChildren = [h('span', 'not an avatar'), ...people(2)];
        updateWrapper();
        expect(items()).toHaveLength(2);
        expect(wrapper.text()).not.toContain('not an avatar');
        expect(warned('other elements are dropped')).toBe(true);
      });

      it('warns about unkeyed children', () => {
        mockChildren = [h(DtAvatar, { fullName: 'No Key' })];
        updateWrapper();
        expect(warned('Give each DtAvatar a unique key')).toBe(true);
      });

      it('does not warn when every child is keyed', () => {
        expect(warned('Give each DtAvatar a unique key')).toBe(false);
      });

      it('reads kebab-case and camelCase props', () => {
        mockChildren = [
          h(DtAvatar, { key: 'a', 'full-name': 'Kebab Name' }),
          h(DtAvatar, { key: 'b', 'image-src': 'a.png', 'image-alt': 'Kebab Alt' }),
          h(DtAvatar, { key: 'c', iconAriaLabel: 'Camel Icon' }),
        ];
        updateWrapper();
        expect(root().attributes('aria-label')).toBe(labelled('Kebab Name, Kebab Alt, and Camel Icon'));
      });

      it.each([
        { case: 'a bare interactive', props: { interactive: '' }, interactive: true },
        { case: 'interactive="interactive"', props: { interactive: 'interactive' }, interactive: true },
        { case: 'a bare clickable', props: { clickable: '' }, interactive: true },
        { case: 'clickable false over interactive', props: { clickable: false, interactive: true }, interactive: false },
      ])('reads $case as DtAvatar does', ({ props, interactive }) => {
        mockChildren = [person(1, props), person(2)];
        updateWrapper();
        expect(root().element.tagName).toBe(interactive ? 'UL' : 'DIV');
      });

      it('applies the stack size to every child, overriding their own', () => {
        mockChildren = [person(1, { size: 600 }), person(2, { size: '100' })];
        mockProps = { size: 400 };
        updateWrapper();
        avatars().forEach((avatar) => expect(avatar.classes()).toContain('d-avatar--size-400'));
      });

      it('hides presence, group count and overlay text', () => {
        mockChildren = [
          person(1, { presence: 'busy' }),
          person(2, { group: 5 }),
          person(3, { 'overlay-text': 'Hi' }),
        ];
        updateWrapper();
        expect(wrapper.find('[data-qa="dt-presence"]').exists()).toBe(false);
        expect(wrapper.find('[data-qa="dt-avatar-count"]').exists()).toBe(false);
        expect(wrapper.text()).not.toContain('Hi');
      });

      it('hides an overlay icon and keeps the child overlay class', () => {
        mockChildren = [
          h(DtAvatar, { key: 'a', fullName: 'A', overlayClass: 'my-overlay' }, { overlayIcon: () => h('i', 'icon') }),
        ];
        updateWrapper();
        const overlay = avatars()[0].element.querySelector('.d-avatar__overlay');
        expect(overlay.classList).toContain('d-d-none');
        expect(overlay.classList).toContain('my-overlay');
      });

      it('merges the child avatarClass and canvasClass with the stack classes', () => {
        mockChildren = [person(1, { 'avatar-class': 'my-avatar', canvasClass: 'my-canvas' }), person(2)];
        updateWrapper();
        const first = avatars()[0];
        expect(first.classes()).toEqual(expect.arrayContaining(['my-avatar', 'd-avatar-stack__avatar']));
        expect([...canvasOf(first).classList]).toEqual(expect.arrayContaining(['my-canvas', 'd-avatar-stack__canvas']));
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

      it.each([100, 150])('shows "+" only at size %s', (size) => {
        mockProps = { size, total: 10 };
        updateWrapper();
        expect(tileText().text()).toBe('+');
      });

      it('shows the count at size 200', () => {
        mockProps = { size: 200, total: 10 };
        updateWrapper();
        expect(tileText().text()).toBe('+7');
      });

      it('uses the stack size for the tile', () => {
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
        expect(tileText().element.parentElement.classList.contains('d-avatar-stack__overflow--small-text')).toBe(small);
      });

      it('hides the visible "+N" from screen readers', () => {
        mockProps = { total: 10 };
        updateWrapper();
        expect(tileText().attributes('aria-hidden')).toBe('true');
      });

      it('replaces the content with the overflow slot, scoped with hiddenCount and total', () => {
        let bindings;
        mockProps = { total: 10, overflowClass: 'my-overflow' };
        mockSlots = { overflow: (data) => { bindings = data; return 'custom'; } };
        updateWrapper();
        expect(tileText().text()).toBe('custom');
        expect(tileText().classes()).toContain('my-overflow');
        expect(bindings).toEqual({ hiddenCount: 7, total: 10 });
      });
    });

    describe('Stacking', () => {
      beforeEach(() => {
        mockProps = { total: 10 };
      });

      it('first-in-front cuts each later avatar on its inline-start side and lowers its z-index', () => {
        updateWrapper();
        const visual = [...avatars(), tile()];
        expect(visual.map((avatar) => canvasOf(avatar).classList.contains('d-avatar-stack__canvas--cut-start')))
          .toEqual([false, true, true, true]);
        const zIndexes = [...items(), tileItem()].map((item) => item.element.style.getPropertyValue('--avatar-stack-item-z'));
        expect(zIndexes).toEqual(['4', '3', '2', '1']);
      });

      it('last-in-front cuts each earlier avatar on its inline-end side and leaves paint order to the DOM', () => {
        mockProps = { ...mockProps, stacking: 'last-in-front' };
        updateWrapper();
        const visual = [...avatars(), tile()];
        expect(visual.map((avatar) => canvasOf(avatar).classList.contains('d-avatar-stack__canvas--cut-end')))
          .toEqual([true, true, true, false]);
        [...items(), tileItem()].forEach((item) => {
          expect(item.element.style.getPropertyValue('--avatar-stack-item-z')).toBe('');
        });
      });

      it('removes the overlap from the first avatar only', () => {
        updateWrapper();
        const visual = [...avatars(), tile()];
        expect(visual.map((avatar) => avatar.classes().includes('d-avatar-stack__avatar--first')))
          .toEqual([true, false, false, false]);
        visual.forEach((avatar) => expect(avatar.classes()).toContain('d-avatar-stack__avatar'));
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
          .toBe(labelled(`Person 1, Person 2, Person 3, and ${more(134)}`));
      });

      it('has no "more" part without a remainder', () => {
        expect(root().attributes('aria-label')).toBe(labelled('Person 1, Person 2, and Person 3'));
      });

      it('announces the exact remainder, not the compact one', () => {
        mockProps = { total: 1256 };
        updateWrapper();
        expect(tileText().text()).toBe('+1.2K');
        expect(root().attributes('aria-label'))
          .toBe(labelled(`Person 1, Person 2, Person 3, and ${more('1,253')}`));
      });

      it('adds an unnamed child to the remainder and warns', () => {
        mockChildren = [person(1), h(DtAvatar, { key: 'x' }), person(3)];
        updateWrapper();
        expect(root().attributes('aria-label')).toBe(labelled(`Person 1, Person 3, and ${more(1)}`));
        expect(warned('has no name and is counted in the remainder')).toBe(true);
      });

      it.each([
        { case: 'aria-label first', props: { 'aria-label': 'Label', fullName: 'Full' }, name: 'Label' },
        { case: 'fullName before imageAlt', props: { fullName: 'Full', imageAlt: 'Alt', imageSrc: 'a.png' }, name: 'Full' },
        { case: 'a non-empty imageAlt', props: { imageAlt: 'Alt', imageSrc: 'a.png', iconAriaLabel: 'Icon' }, name: 'Alt' },
        { case: 'iconAriaLabel last', props: { imageAlt: '', imageSrc: 'a.png', iconAriaLabel: 'Icon' }, name: 'Icon' },
      ])('names a child by $case', ({ props, name }) => {
        mockChildren = [h(DtAvatar, { key: 'a', ...props })];
        updateWrapper();
        expect(root().attributes('aria-label')).toBe(labelled(name));
      });

      it('counts people when nobody shown has a name', () => {
        mockChildren = [h(DtAvatar, { key: 'a' }), h(DtAvatar, { key: 'b' }), h(DtAvatar, { key: 'c' })];
        updateWrapper();
        expect(root().attributes('aria-label')).toBe(labelled(`${fsi(3)} people`));
      });

      it('is the names alone without a label, and warns', () => {
        mockProps = { label: undefined };
        updateWrapper();
        expect(root().attributes('aria-label')).toBe('Person 1, Person 2, and Person 3');
        expect(warned('Set label')).toBe(true);
      });

      it('does not warn about the label when it is set', () => {
        expect(warned('Set label')).toBe(false);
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
                ['en-US', 'avatar-stack-test', enUS],
                ['es-LA', 'avatar-stack-test', 'TEST_ONLY_MESSAGE = Fixture without DtAvatarStack keys'],
              ]),
            }),
            allowedLocales: ['en-US', 'es-LA'],
            fallbackLocale: 'en-US',
            preferredLocale: 'es-LA',
            namespaces: ['avatar-stack-test'],
            storageWrapper: new MemoryStorageWrapper(),
          });
          localization.i18n = manager.useI18N('avatar-stack-test');
          vi.spyOn(DialtoneLocalization.prototype, 'currentLocale', 'get').mockReturnValue('es-LA');
        });

        afterEach(() => {
          localization.i18n = englishI18n;
        });

        it('falls back to English strings with that locale\'s list punctuation', () => {
          mockProps = { total: 137 };
          updateWrapper();
          expect(root().attributes('aria-label'))
            .toBe(labelled(`Person 1, Person 2, Person 3 y ${more(134)}`));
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
        expect(srText().text()).toBe(labelled('Person 1, Person 2, and Person 3'));
        expect(srText().classes()).toContain('d-vi-visible-sr');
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

      it('emits overflow-click', async () => {
        await tile().trigger('click');
        expect(wrapper.emitted('overflow-click')).toHaveLength(1);
      });

      it('says people when nobody shown has a name', () => {
        mockChildren = [h(DtAvatar, { key: 'a' }), h(DtAvatar, { key: 'b' })];
        updateWrapper();
        expect(srText().text()).toBe(labelled(`${fsi(2)} people`));
      });
    });

    it('does not emit overflow-click when the tile is not a button', async () => {
      mockProps = { total: 10 };
      updateWrapper();
      await tile().trigger('click');
      expect(wrapper.emitted('overflow-click')).toBeUndefined();
    });

    describe('An avatar is focusable (C)', () => {
      const interactiveChildren = () => [
        person(1, { interactive: true }),
        person(2, { interactive: true, 'aria-label': 'Own label' }),
        person(3),
      ];

      beforeEach(() => {
        mockChildren = interactiveChildren();
        mockProps = { total: 10 };
        updateWrapper();
      });

      it('is a list named by the label', () => {
        expect(root().element.tagName).toBe('UL');
        expect(root().attributes('role')).toBe('list');
        expect(root().attributes('aria-label')).toBe('Participants');
        items().forEach((item) => expect(item.element.tagName).toBe('LI'));
      });

      it('names interactive children and keeps their own aria-label', () => {
        const [first, second] = avatars();
        expect(first.element.tagName).toBe('BUTTON');
        expect(first.attributes('aria-label')).toBe('Person 1');
        expect(second.attributes('aria-label')).toBe('Own label');
      });

      it('hides a non-interactive avatar next to its name', () => {
        const third = items()[2];
        expect(avatars()[2].attributes('aria-hidden')).toBe('true');
        expect(third.find('[data-qa="dt-avatar-stack-sr-name"]').text()).toBe('Person 3');
      });

      it('puts the tile last, hidden next to "N more"', () => {
        const listItems = root().element.children;
        expect(listItems[listItems.length - 1]).toBe(tileItem().element);
        expect(tile().attributes('aria-hidden')).toBe('true');
        expect(tileItem().find('[data-qa="dt-avatar-stack-sr-name"]').text()).toBe(more(7));
      });

      it('hides an unnamed non-interactive item and counts it on the tile', () => {
        mockChildren = [person(1, { interactive: true }), h(DtAvatar, { key: 'x' }), person(3)];
        updateWrapper();
        expect(items()[1].attributes('aria-hidden')).toBe('true');
        expect(tileItem().find('[data-qa="dt-avatar-stack-sr-name"]').text()).toBe(more(8));
        expect(warned('has no name and is counted in the remainder')).toBe(true);
      });

      it('counts an unnamed non-interactive item in a hidden item when there is no tile', () => {
        mockChildren = [person(1, { interactive: true }), h(DtAvatar, { key: 'x' })];
        mockProps = {};
        updateWrapper();
        expect(tile().exists()).toBe(false);
        expect(wrapper.find('[data-qa="dt-avatar-stack-sr-remainder"]').text()).toBe(more(1));
      });

      it('makes the tile a button item with overflowInteractive', () => {
        mockProps = { total: 10, overflowInteractive: true };
        updateWrapper();
        expect(tile().element.tagName).toBe('BUTTON');
        expect(tile().attributes('aria-label')).toBe(more(7));
        expect(tileItem().element.tagName).toBe('LI');
      });

      it('warns about an unnamed interactive child', () => {
        mockChildren = [h(DtAvatar, { key: 'x', interactive: true })];
        updateWrapper();
        expect(warned('An interactive DtAvatar has no name')).toBe(true);
      });
    });

    describe.each([
      { structure: 'A', props: { total: 10 }, children: () => people(3) },
      { structure: 'B', props: { total: 10, overflowInteractive: true }, children: () => people(3) },
      {
        structure: 'C',
        props: { total: 10 },
        children: () => [person(1, { interactive: true }), person(2), h(DtAvatar, { key: 'x' })],
      },
    ])('In every structure ($structure)', ({ props, children }) => {
      beforeEach(() => {
        mockProps = { ...props, size: 400 };
        mockChildren = children();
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

    describe('Target size', () => {
      it.each([
        { case: 'interactive at 250', size: 250, spacing: 'default', interactive: true, warns: true },
        { case: 'interactive at 300', size: 300, spacing: 'default', interactive: true, warns: false },
        { case: 'interactive at 300 compact', size: 300, spacing: 'compact', interactive: true, warns: true },
        { case: 'interactive at 400 compact', size: 400, spacing: 'compact', interactive: true, warns: false },
        { case: 'overflowInteractive at 200', size: 200, spacing: 'default', overflow: true, warns: true },
        { case: 'nothing focusable at 100', size: 100, spacing: 'default', warns: false },
      ])('warns for $case: $warns', ({ size, spacing, interactive, overflow, warns }) => {
        mockChildren = people(3, interactive ? { interactive: true } : {});
        mockProps = { size, spacing, total: 10, overflowInteractive: !!overflow };
        updateWrapper();
        expect(warned('need size')).toBe(warns);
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

    it('keeps the root element, its name and classes when animated', () => {
      mockProps = { animate: true, total: 10 };
      updateWrapper();
      expect(root().element.tagName).toBe('DIV');
      expect(root().classes()).toContain('d-avatar-stack');
      expect(root().attributes('role')).toBe('img');
      expect(items()).toHaveLength(3);
    });

    it('renders the list as the TransitionGroup tag when animated', () => {
      mockChildren = [person(1, { interactive: true })];
      mockProps = { animate: true };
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
        expect(item.classes()).toContain('d-avatar-stack__item--leave-active');
        expect(item.element.style.getPropertyValue('inset-inline-start')).toBe('0px');
      });
      await vi.waitFor(() => expect(items()).toHaveLength(1));
    });

    it('does not animate the first render', () => {
      mockProps = { animate: true };
      updateWrapper();
      items().forEach((item) => expect(item.classes()).not.toContain('d-avatar-stack__item--enter-active'));
    });
  });
});

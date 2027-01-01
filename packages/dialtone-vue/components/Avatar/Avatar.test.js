import { mount } from '@vue/test-utils';
import { DtIconUser } from '@dialpad/dialtone-icons/vue';
import DtAvatar from './Avatar.vue';
import { AVATAR_KIND_MODIFIERS, AVATAR_SIZE_MODIFIERS, colorToFamilyVariant } from './AvatarConstants';
import {
  AVATAR_GLYPH_HAND_OFF_STEPS,
  AVATAR_GLYPH_NAMES,
  AVATAR_GLYPH_OFFSET,
  AVATAR_GLYPH_IDLE_SECONDS,
  AVATAR_GLYPH_ROLES,
  AVATAR_GLYPH_VIEWBOX,
  getGlyphIdleDelay,
  getGlyphRender,
} from './AvatarGlyphs';
import { extractInitialsFromName } from './Utils';

const MOCK_AVATAR_STUB = vi.fn();
const MOCK_IMAGE_SOURCE = 'image.png';
const MOCK_IMAGE_ALT = 'image alt';
const MOCK_INITIALS = 'JN';
const MOCK_SIZE = 'lg';
const MOCK_GROUP = 25;
const MOCK_CUSTOM_CLASS = 'my-custom-class';
const MOCK_ICON_SLOT = '<dt-icon-user />';
let MOCK_ELEMENT = null;

const baseProps = {
  fullName: 'Jaqueline Nackos',
  imageAlt: MOCK_IMAGE_ALT,
};
const baseAttrs = {};

let mockProps = {};
let mockAttrs = {};
let mockSlots = {};

describe('DtAvatar Tests', () => {
  let wrapper;
  let image;
  let count;
  let presence;
  let iconWrapper;

  const updateWrapper = () => {
    wrapper = mount(DtAvatar, {
      props: { ...baseProps, ...mockProps },
      attrs: { ...baseAttrs, ...mockAttrs },
      slots: { ...mockSlots },
      global: {
        components: {
          DtIconUser,
        },
      },
    });

    image = wrapper.find('[data-qa="dt-avatar-image"]');
    count = wrapper.find('[data-qa="dt-avatar-count"]');
    presence = wrapper.find('[data-qa="dt-presence"]');
    iconWrapper = wrapper.find('[data-qa="dt-avatar-icon"]');
  };

  beforeEach(() => {
    updateWrapper();
  });

  afterEach(() => {
    mockProps = {};
    mockAttrs = {};
    mockSlots = {};
  });

  describe('Presentation Tests', () => {
    describe('When the avatar renders', () => {
      it('should exists', () => {
        expect(wrapper.exists()).toBeTruthy();
      });

      it('should render the avatar', () => {
        expect(wrapper.exists()).toBe(true);
      });
    });

    describe('When the imageSrc is provided', () => {
      beforeEach(() => {
        mockProps = { imageSrc: MOCK_IMAGE_SOURCE };

        updateWrapper();
      });

      it('image should exist', () => {
        expect(image).toBeTruthy();
      });

      it('src should match those provided by attrs', () => {
        expect(image.attributes('src')).toBe(MOCK_IMAGE_SOURCE);
      });

      it('alt should match those provided by attrs', () => {
        expect(image.attributes('alt')).toBe(MOCK_IMAGE_ALT);
      });
    });

    describe('When the icon slot is provided', () => {
      beforeEach(() => {
        mockSlots = { icon: MOCK_ICON_SLOT };

        updateWrapper();
      });

      it('should render icon wrapper', () => {
        expect(iconWrapper.exists()).toBeTruthy();
      });

      it('should have correct class', () => {
        expect(iconWrapper.classes(AVATAR_KIND_MODIFIERS.icon)).toBe(true);
      });

      it('should render the custom icon', () => {
        expect(iconWrapper.findComponent(DtIconUser).exists()).toBe(true);
      });
    });

    describe('When the icon slot content toggles without remounting', () => {
      const ToggleHost = {
        components: { DtAvatar, DtIconUser },
        props: { showIcon: Boolean },
        template: `
          <dt-avatar full-name="Jaqueline Nackos">
            <template v-if="showIcon" #icon><dt-icon-user /></template>
          </dt-avatar>
        `,
      };

      const mountHost = (showIcon) => mount(ToggleHost, { props: { showIcon } });
      const findIcon = (host) => host.find('[data-qa="dt-avatar-icon"]');

      it('should not render the icon initially when the slot is absent', () => {
        expect(findIcon(mountHost(false)).exists()).toBe(false);
      });

      it('should render initials initially when the slot is absent', () => {
        expect(mountHost(false).text()).toBe(MOCK_INITIALS);
      });

      it('should render the icon after the slot is provided', async () => {
        const host = mountHost(false);

        await host.setProps({ showIcon: true });

        expect(findIcon(host).exists()).toBe(true);
      });

      it('should not render the icon after the slot is removed again', async () => {
        const host = mountHost(true);

        await host.setProps({ showIcon: false });

        expect(findIcon(host).exists()).toBe(false);
      });

      it('should render initials again after the slot is removed again', async () => {
        const host = mountHost(true);

        await host.setProps({ showIcon: false });

        expect(host.text()).toBe(MOCK_INITIALS);
      });
    });

    describe('When no seed, family, variant or color is provided', () => {
      it('should keep the same random color after every re-render', async () => {
        const readColor = () => {
          const el = wrapper.find('[data-qa="dt-avatar"]');
          return {
            family: el.attributes('data-avatar-family'),
            variant: el.attributes('data-avatar-variant'),
          };
        };
        const initialColor = readColor();
        const colors = [];

        for (let i = 0; i < 5; i++) {
          await wrapper.setProps({ fullName: `Jaqueline Nackos ${i}`, size: i % 2 ? 'lg' : 'sm' });
          colors.push(readColor());
        }

        expect(colors).toEqual(Array(5).fill(initialColor));
      });
    });

    describe('With no imageSrc or iconName is provided', () => {
      it('should display initials', () => {
        expect(wrapper.text()).toBe(MOCK_INITIALS);
      });

      it('should have correct class', () => {
        const avatarWithInitials = wrapper.find('.' + AVATAR_KIND_MODIFIERS.initials);

        expect(avatarWithInitials.exists()).toBeTruthy();
      });

      describe('When size is sm', () => {
        it('shows a single character', () => {
          mockProps = { size: 'sm' };

          updateWrapper();

          expect(wrapper.text()).toBe(MOCK_INITIALS[0]);
        });
      });

      describe('When size is xs', () => {
        it('has no initials', () => {
          mockProps = { size: 'xs' };

          updateWrapper();

          expect(wrapper.text()).toBe('');
        });
      });
    });

    describe('When size is provided', () => {
      it('should have size variant class on the avatar', () => {
        mockProps = { size: MOCK_SIZE };

        updateWrapper();

        expect(wrapper.classes(AVATAR_SIZE_MODIFIERS[MOCK_SIZE])).toBe(true);
      });
    });

    describe('When group is provided', () => {
      beforeEach(() => {
        mockProps = { group: MOCK_GROUP };

        updateWrapper();
      });

      it('should have group count', () => {
        expect(count).toBeTruthy();
      });

      it('should have the correct group number', () => {
        expect(count.text()).toBe(MOCK_GROUP.toString());
      });

      it('should not render group if group value is 1 or less', async () => {
        await wrapper.setProps({ group: 1 });

        count = wrapper.find('[data-qa="dt-avatar-count"]');

        expect(count.exists()).toBe(false);
      });

      it.each([
        [9, true, false, false],
        [10, true, true, false],
        [99, true, true, false],
        [100, true, false, true],
      ])('group %i applies d-avatar--group=%s, digits-2=%s, digits-3=%s', async (group, hasGroup, hasDigits2, hasDigits3) => {
        await wrapper.setProps({ group });
        expect(wrapper.classes('d-avatar--group')).toBe(hasGroup);
        expect(wrapper.classes('d-avatar--group-digits-2')).toBe(hasDigits2);
        expect(wrapper.classes('d-avatar--group-digits-3')).toBe(hasDigits3);
      });

      it('shows 99+ when group is 100 or more', async () => {
        await wrapper.setProps({ group: 100 });
        const count = wrapper.find('[data-qa="dt-avatar-count"]');
        expect(count.text()).toBe('99+');
      });
    });

    describe('When seed is set', () => {
      // note we keep these tests in sync with the android team, so do not change without communicating with them.
      // The seed determines family (1-12) and variant (0-9) deterministically via getRandomFamilyVariant()
      // Algorithm: hash seed string, family = (absHash % 12) + 1, variant = floor(absHash / 12) % 10
      it.each([
        ['a', '2', '8'],
        ['aaa', '10', '6'],
        ['bbbbb', '11', '0'],
      ])('when seed is set to: %s data-avatar-family: %s and data-avatar-variant: %s should be set', (seed, expectedFamily, expectedVariant) => {
        mockProps = { seed };

        updateWrapper();

        expect(wrapper.attributes('data-avatar-family')).toBe(expectedFamily);
        expect(wrapper.attributes('data-avatar-variant')).toBe(expectedVariant);
      });
    });

    describe('With Presence', () => {
      it('should not render presence if presence prop is not defined', async () => {
        await wrapper.setProps({ presence: null });

        presence = wrapper.find('[data-qa="dt-presence"]');

        expect(presence.exists()).toBe(false);
      });

      it('should render presence when presence prop is defined', async () => {
        await wrapper.setProps({ presence: 'active' });

        presence = wrapper.find('[data-qa="dt-presence"]');

        expect(presence.exists()).toBe(true);
        expect(presence.classes('d-avatar__presence')).toBe(true);
        expect(wrapper.classes('d-avatar--presence')).toBe(true);
      });

      it('should pass through data in presenceProps to the presence component', async () => {
        await wrapper.setProps({
          presence: 'active',
          presenceProps: {
            'aria-live': 'assertive',
            'random-attribute': 'value',
            propValue: 2,
          },
        });

        presence = wrapper.find('[data-qa="dt-presence"]');

        expect(presence.exists()).toBe(true);
        expect(presence.attributes('aria-live')).toBe('assertive');
        expect(presence.attributes('random-attribute')).toBe('value');
      });

      it('should update presence styles based on Avatar size', async () => {
        await wrapper.setProps({
          size: 'md',
          presence: 'active',
        });

        presence = wrapper.find('[data-qa="dt-presence"]');

        expect(presence.classes('d-avatar__presence--md')).toBe(true);

        await wrapper.setProps({
          size: 'lg',
          presence: 'active',
        });

        presence = wrapper.find('[data-qa="dt-presence"]');

        expect(presence.classes('d-avatar__presence--lg')).toBe(true);
      });

      it('should not render presence or presence class when group is shown', async () => {
        await wrapper.setProps({ presence: 'active', group: 25 });

        presence = wrapper.find('[data-qa="dt-presence"]');

        expect(presence.exists()).toBe(false);
        expect(wrapper.classes('d-avatar--presence')).toBe(false);
      });
    });

    describe('When deactivated is provided', () => {
      it('should apply deactivated class when true', async () => {
        await wrapper.setProps({ deactivated: true });

        expect(wrapper.classes('d-avatar--deactivated')).toBe(true);
      });

      it('should not apply deactivated class when false', async () => {
        await wrapper.setProps({ deactivated: false });

        expect(wrapper.classes('d-avatar--deactivated')).toBe(false);
      });
    });
  });

  describe('Interactivity Tests', () => {
    describe('When interactive is false (default)', () => {
      describe('When avatar is clicked', () => {
        beforeEach(async () => {
          mockAttrs = { onClick: MOCK_AVATAR_STUB };

          updateWrapper();

          await wrapper.trigger('click');
        });

        it('Should not call listener', async () => {
          expect(MOCK_AVATAR_STUB).toHaveBeenCalledTimes(0);
        });

        it('Should not emit click event', () => {
          expect(wrapper.emitted()).not.toHaveProperty('click');
        });
      });
    });
    describe('When interactive is true', () => {
      describe('When avatar is clicked', () => {
        beforeEach(async () => {
          mockProps = { interactive: true };
          mockAttrs = { onClick: MOCK_AVATAR_STUB };

          updateWrapper();

          await wrapper.trigger('click');
        });

        it('Should call listener', async () => {
          expect(MOCK_AVATAR_STUB).toBeCalledTimes(1);
        });

        it('Should emit click event', () => {
          expect(wrapper.emitted()).toHaveProperty('click');
        });
      });
    });
    describe('When deprecated clickable prop is true', () => {
      describe('When avatar is clicked', () => {
        beforeEach(async () => {
          MOCK_AVATAR_STUB.mockClear();
          mockProps = { clickable: true };
          mockAttrs = { onClick: MOCK_AVATAR_STUB };

          updateWrapper();

          await wrapper.trigger('click');
        });

        it('Should call listener', async () => {
          expect(MOCK_AVATAR_STUB).toBeCalledTimes(1);
        });

        it('Should emit click event', () => {
          expect(wrapper.emitted()).toHaveProperty('click');
        });
      });
    });
  });

  describe('Validation Tests', () => {
    describe('Size Validator', () => {
      describe('When provided size is in AVATAR_SIZE_MODIFIERS', () => {
        it('passes custom prop validation', () => {
          expect(DtAvatar.props.size.validator(DtAvatar.props.size.default)).toBe(true);
        });
      });

      describe('When provided size is not in AVATAR_SIZE_MODIFIERS', () => {
        it('fails custom prop validation', () => {
          expect(DtAvatar.props.size.validator(`INVALID_SIZE`)).toBe(false);
        });
      });
    });

    describe('Group Validator', () => {
      describe('When provided group is valid to show group count', () => {
        it('passes custom prop validation', () => {
          expect(DtAvatar.props.group.validator(2)).toBe(true);
        });
      });

      describe('When provided group is not in the valid range (below min)', () => {
        it('fails custom prop validation', () => {
          expect(DtAvatar.props.group.validator(1)).toBe(false);
        });
      });
    });
  });

  describe('Extendability Tests', () => {
    describe('When an avatar class is provided', () => {
      it('should apply custom class to child', () => {
        mockProps.avatarClass = MOCK_CUSTOM_CLASS;

        updateWrapper();

        MOCK_ELEMENT = wrapper.find('[data-qa="dt-avatar"]');

        expect(wrapper.find('.my-custom-class').html()).toBe(MOCK_ELEMENT.html());
      });
    });
  });

  describe('avatarStyles passthrough', () => {
    it('should preserve incoming attrs.style object keys', () => {
      mockAttrs = { style: { color: 'red', 'font-size': '14px' } };

      updateWrapper();

      const style = wrapper.attributes('style');
      expect(style).toContain('color: red');
      expect(style).toContain('font-size: 14px');
    });

    it('should preserve incoming attrs.style string', () => {
      mockAttrs = { style: 'color: red; font-size: 14px' };

      updateWrapper();

      const style = wrapper.attributes('style');
      expect(style).toContain('color: red');
      expect(style).toContain('font-size: 14px');
    });

    it('should preserve incoming attrs.style array', () => {
      mockAttrs = { style: [{ color: 'red' }, { 'font-size': '14px' }] };

      updateWrapper();

      const style = wrapper.attributes('style');
      expect(style).toContain('color: red');
      expect(style).toContain('font-size: 14px');
    });
  });

  describe('When family and variant props are provided', () => {
    it('should set data-avatar-family attribute', () => {
      mockProps = { family: 5, variant: 3 };

      updateWrapper();

      expect(wrapper.attributes('data-avatar-family')).toBe('5');
    });

    it('should set data-avatar-variant attribute', () => {
      mockProps = { family: 5, variant: 3 };

      updateWrapper();

      expect(wrapper.attributes('data-avatar-variant')).toBe('3');
    });

    it('should override seed-based color when explicit family/variant are set', () => {
      mockProps = { seed: 'test-user', family: 12, variant: 0 };

      updateWrapper();

      expect(wrapper.attributes('data-avatar-family')).toBe('12');
      expect(wrapper.attributes('data-avatar-variant')).toBe('0');
    });
  });

  describe('When iconOnly is provided', () => {
    it('should apply icon-only class when true', () => {
      mockSlots = { icon: MOCK_ICON_SLOT };
      mockProps = { iconOnly: true };

      updateWrapper();

      expect(wrapper.classes('d-avatar--icon-only')).toBe(true);
    });

    it('should omit data-avatar-family when iconOnly is true', () => {
      mockSlots = { icon: MOCK_ICON_SLOT };
      mockProps = { iconOnly: true, family: 5, variant: 3 };

      updateWrapper();

      expect(wrapper.attributes('data-avatar-family')).toBeUndefined();
    });

    it('should omit data-avatar-variant when iconOnly is true', () => {
      mockSlots = { icon: MOCK_ICON_SLOT };
      mockProps = { iconOnly: true, family: 5, variant: 3 };

      updateWrapper();

      expect(wrapper.attributes('data-avatar-variant')).toBeUndefined();
    });
  });

  describe('When icon slot determines family/variant', () => {
    it('should omit data-avatar-family when icon slot is provided', () => {
      mockSlots = { icon: MOCK_ICON_SLOT };

      updateWrapper();

      expect(wrapper.attributes('data-avatar-family')).toBeUndefined();
    });

    it('should omit data-avatar-variant when icon slot is provided', () => {
      mockSlots = { icon: MOCK_ICON_SLOT };

      updateWrapper();

      expect(wrapper.attributes('data-avatar-variant')).toBeUndefined();
    });
  });

  describe('Group digit capping by size', () => {
    it.each([
      ['100', 10, '9+'],
      ['150', 10, '9+'],
      ['200', 10, '9+'],
      ['250', 10, '9+'],
    ])('size %s caps group %i to "%s"', (size, group, expected) => {
      mockProps = { size, group };

      updateWrapper();

      const countEl = wrapper.find('[data-qa="dt-avatar-count"]');
      expect(countEl.text()).toBe(expected);
    });

    it.each([
      ['300', 10, '10'],
      ['400', 99, '99'],
      ['500', 100, '99+'],
    ])('size %s shows group %i as "%s"', (size, group, expected) => {
      mockProps = { size, group };

      updateWrapper();

      const countEl = wrapper.find('[data-qa="dt-avatar-count"]');
      expect(countEl.text()).toBe(expected);
    });

    it('small sizes show single-digit groups without capping', () => {
      mockProps = { size: '200', group: 5 };

      updateWrapper();

      const countEl = wrapper.find('[data-qa="dt-avatar-count"]');
      expect(countEl.text()).toBe('5');
    });
  });

  describe('colorToFamilyVariant mapping', () => {
    it.each([
      ['100', 1, 0],
      ['540', 5, 4],
      ['1020', 10, 2],
      ['1290', 12, 9],
    ])('maps color code "%s" to family %i, variant %i', (code, expectedFamily, expectedVariant) => {
      const result = colorToFamilyVariant(code);
      expect(result).toEqual({ family: expectedFamily, variant: expectedVariant });
    });

    it('returns null for invalid color codes', () => {
      expect(colorToFamilyVariant('0')).toBeNull();
      expect(colorToFamilyVariant('1305')).toBeNull();
      expect(colorToFamilyVariant('abc')).toBeNull();
    });

    it('applies color prop correctly via the component', () => {
      mockProps = { color: '540' };

      updateWrapper();

      expect(wrapper.attributes('data-avatar-family')).toBe('5');
      expect(wrapper.attributes('data-avatar-variant')).toBe('4');
    });
  });

  describe('extractInitialsFromName Utility Tests', () => {
    describe('When provided with valid names', () => {
      it('should extract initials from first and last name', () => {
        expect(extractInitialsFromName('John Doe')).toBe('JD');
      });

      it('should extract initials from multiple names (first and last only)', () => {
        expect(extractInitialsFromName('John Michael Doe')).toBe('JD');
      });
    });

    describe('When provided with names containing special characters', () => {
      it('should remove special characters and extract initials', () => {
        expect(extractInitialsFromName('John Doe (General Manager)')).toBe('JM');
        expect(extractInitialsFromName('John Doe [Contractor]')).toBe('JC');
      });

      it('should handle names with numbers', () => {
        expect(extractInitialsFromName('John Doe 123')).toBe('J1');
      });
    });

    describe('When provided with international names', () => {
      it('should handle Japanese kanji characters', () => {
        expect(extractInitialsFromName('田中太郎')).toBe('田中');
      });
    });

    describe('When provided with emojis', () => {
      it('should remove emojis from names', () => {
        expect(extractInitialsFromName('John Doe 😀')).toBe('JD');
      });
    });
  });
  describe('Glyph avatars', () => {
    const glyphWrapper = (props = {}, attrs = {}) => mount(DtAvatar, {
      props: { glyph: 'ring-turn', seed: 'agent-1', ...props },
      attrs,
    });

    it('should render the glyph in place of initials, image and icon', () => {
      const glyphAvatar = glyphWrapper({ fullName: 'Sarah Agent', imageSrc: MOCK_IMAGE_SOURCE, imageAlt: '' });
      expect(glyphAvatar.find('[data-qa="dt-avatar-glyph"]').exists()).toBe(true);
      expect(glyphAvatar.find('[data-qa="dt-avatar-image"]').exists()).toBe(false);
      expect(glyphAvatar.find('.d-avatar__initials').exists()).toBe(false);
    });

    it('should add the glyph classes and keep the avatar color', () => {
      const glyphAvatar = glyphWrapper();
      expect(glyphAvatar.classes()).toContain('d-avatar--glyph');
      expect(glyphAvatar.find('.d-avatar__glyph').classes()).toContain(AVATAR_KIND_MODIFIERS.glyph);
      expect(glyphAvatar.attributes('data-avatar-family')).toBeDefined();
      expect(glyphAvatar.attributes('data-avatar-variant')).toBeDefined();
    });

    it('should keep the size class of a regular avatar', () => {
      expect(glyphWrapper({ size: 500 }).classes()).toContain(AVATAR_SIZE_MODIFIERS[500]);
    });

    it('should hide the glyph from assistive technology', () => {
      expect(glyphWrapper().find('[data-qa="dt-avatar-glyph"]').attributes('aria-hidden')).toBe('true');
    });

    it('should not announce a glyph avatar when nothing names it', () => {
      const glyphAvatar = glyphWrapper();
      expect(glyphAvatar.attributes('role')).toBeUndefined();
      expect(glyphAvatar.attributes('aria-label')).toBeUndefined();
      expect(glyphAvatar.find('[data-qa="dt-avatar-glyph"]').attributes('aria-hidden')).toBe('true');
    });

    it('should keep overlay text readable on an unnamed glyph avatar', () => {
      const glyphAvatar = glyphWrapper({ overlayText: '+2' });
      expect(glyphAvatar.attributes('aria-hidden')).toBeUndefined();
      expect(glyphAvatar.text()).toContain('+2');
    });

    it('should not add role or aria-hidden to a regular avatar', () => {
      const avatar = mount(DtAvatar, { props: { fullName: 'Sarah Connor' } });
      expect(avatar.attributes('role')).toBeUndefined();
      expect(avatar.attributes('aria-hidden')).toBeUndefined();
    });

    it('should expose an image role so ariaLabel names the avatar', () => {
      const glyphAvatar = glyphWrapper({ ariaLabel: 'Sarah, AI agent' });
      expect(glyphAvatar.attributes('role')).toBe('img');
      expect(glyphAvatar.attributes('aria-label')).toBe('Sarah, AI agent');
    });

    it('should expose an image role so ariaLabelledby names the avatar', () => {
      const glyphAvatar = glyphWrapper({ ariaLabelledby: 'agent-name' });
      expect(glyphAvatar.attributes('role')).toBe('img');
      expect(glyphAvatar.attributes('aria-labelledby')).toBe('agent-name');
    });

    it('should render a button without an image role when interactive', () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => {});
      const glyphAvatar = glyphWrapper({ interactive: true, ariaLabel: 'Sarah, AI agent' });
      expect(glyphAvatar.element.tagName).toBe('BUTTON');
      expect(glyphAvatar.attributes('role')).toBeUndefined();
      expect(glyphAvatar.attributes('aria-label')).toBe('Sarah, AI agent');
      expect(error).not.toHaveBeenCalled();
      error.mockRestore();
    });

    it('should log when an interactive glyph avatar has no accessible name', () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => {});
      glyphWrapper({ interactive: true, fullName: 'Sarah Agent' });
      expect(error).toHaveBeenCalledWith(expect.stringContaining('aria-label or aria-labelledby required'));
      error.mockRestore();
    });

    it('should render nothing for a glyph name inherited from Object.prototype', () => {
      expect(getGlyphRender('constructor', 300)).toBeNull();
      expect(getGlyphRender('toString', 200)).toBeNull();
    });

    it('should not add the presence mask or indicator to a glyph avatar', () => {
      const glyphAvatar = glyphWrapper({ presence: 'active' });
      expect(glyphAvatar.classes()).not.toContain('d-avatar--presence');
      expect(glyphAvatar.find('[data-qa="dt-presence"]').exists()).toBe(false);
    });

    it('should drop the image-loaded styling while a glyph replaces a loaded image', async () => {
      const glyphAvatar = mount(DtAvatar, {
        props: { imageSrc: MOCK_IMAGE_SOURCE, imageAlt: '', seed: 'agent-1' },
      });
      await glyphAvatar.vm.$nextTick();
      await glyphAvatar.find('[data-qa="dt-avatar-image"]').trigger('load');
      expect(glyphAvatar.find('.d-avatar__canvas').classes()).toContain('d-avatar--image-loaded');

      await glyphAvatar.setProps({ glyph: 'ring-turn' });
      expect(glyphAvatar.find('.d-avatar__canvas').classes()).not.toContain('d-avatar--image-loaded');
    });

    it('should fall back to initials when the image errors after the glyph is cleared', async () => {
      const glyphAvatar = mount(DtAvatar, {
        props: { glyph: 'ring-turn', imageSrc: MOCK_IMAGE_SOURCE, imageAlt: '', fullName: 'Sarah Agent' },
      });
      await glyphAvatar.setProps({ glyph: undefined });
      await glyphAvatar.vm.$nextTick();
      await glyphAvatar.vm.$nextTick();
      await glyphAvatar.find('[data-qa="dt-avatar-image"]').trigger('error');
      expect(glyphAvatar.find('[data-qa="dt-avatar-image"]').exists()).toBe(false);
      expect(glyphAvatar.find('.d-avatar__initials').exists()).toBe(true);
    });

    it('should not turn when inactive', () => {
      expect(glyphWrapper().classes()).not.toContain('d-avatar--glyph-active');
    });

    it('should turn when glyphActive is set', () => {
      expect(glyphWrapper({ glyphActive: true }).classes()).toContain('d-avatar--glyph-active');
    });

    describe('finishing the loop', () => {
      afterEach(() => { vi.useRealTimers(); });

      it('should keep playing after glyphActive turns off until the loop ends', async () => {
        const glyphAvatar = glyphWrapper({ glyphActive: true });
        await glyphAvatar.setProps({ glyphActive: false });
        expect(glyphAvatar.classes()).toContain('d-avatar--glyph-active');

        await glyphAvatar.find('[data-qa="dt-avatar-glyph"]').trigger('animationiteration');
        expect(glyphAvatar.classes()).not.toContain('d-avatar--glyph-active');
      });

      it('should finish the loop when the glyph started at rest', async () => {
        const glyphAvatar = glyphWrapper();
        await glyphAvatar.setProps({ glyphActive: true });
        const glyph = glyphAvatar.find('[data-qa="dt-avatar-glyph"]');
        await glyph.trigger('animationiteration');
        await glyphAvatar.setProps({ glyphActive: false });
        expect(glyphAvatar.classes()).toContain('d-avatar--glyph-active');

        await glyph.trigger('animationiteration');
        expect(glyphAvatar.classes()).not.toContain('d-avatar--glyph-active');
      });

      it('should not play a glyph set again while a stop is pending', async () => {
        vi.useFakeTimers();
        const glyphAvatar = glyphWrapper({ glyphActive: true });
        await glyphAvatar.setProps({ glyphActive: false });
        await glyphAvatar.setProps({ glyph: undefined });
        await glyphAvatar.setProps({ glyph: 'plus-fold' });
        expect(glyphAvatar.classes()).not.toContain('d-avatar--glyph-active');
      });

      it('should rest on its own when no animation runs to end the loop', async () => {
        vi.useFakeTimers();
        const glyphAvatar = glyphWrapper({ glyphActive: true });
        await glyphAvatar.setProps({ glyphActive: false });
        vi.advanceTimersByTime(2600);
        await glyphAvatar.vm.$nextTick();
        expect(glyphAvatar.classes()).not.toContain('d-avatar--glyph-active');
      });

      it('should keep playing when glyphActive turns back on before the loop ends', async () => {
        vi.useFakeTimers();
        const glyphAvatar = glyphWrapper({ glyphActive: true });
        await glyphAvatar.setProps({ glyphActive: false });
        await glyphAvatar.setProps({ glyphActive: true });
        vi.advanceTimersByTime(5000);
        await glyphAvatar.find('[data-qa="dt-avatar-glyph"]').trigger('animationiteration');
        expect(glyphAvatar.classes()).toContain('d-avatar--glyph-active');
      });

      it('should ignore loop ends while resting', async () => {
        const glyphAvatar = glyphWrapper();
        await glyphAvatar.find('[data-qa="dt-avatar-glyph"]').trigger('animationiteration');
        expect(glyphAvatar.classes()).not.toContain('d-avatar--glyph-active');
      });
    });

    describe('pixel snapping at small sizes', () => {
      const PX = { 100: 16, 150: 20, 200: 24, 250: 28 };
      const isWhole = (value) => Math.abs(value - Math.round(value)) < 1e-9;

      describe.each(AVATAR_GLYPH_NAMES)('%s', (glyph) => {
        it.each(Object.keys(PX))('should put every dot on whole pixels at size %s', (size) => {
          const perUnit = PX[size] / AVATAR_GLYPH_VIEWBOX;
          const { side, groups } = getGlyphRender(glyph, size);
          expect(isWhole(side * perUnit)).toBe(true);
          groups.flatMap((group) => group.dots).forEach((dot) => {
            expect(isWhole((AVATAR_GLYPH_OFFSET + dot.x - side / 2) * perUnit)).toBe(true);
            expect(isWhole((AVATAR_GLYPH_OFFSET + dot.y - side / 2) * perUnit)).toBe(true);
            const move = dot.fold ?? dot.handOff;
            if (move) {
              expect(isWhole(move.dx * perUnit)).toBe(true);
              expect(isWhole(move.dy * perUnit)).toBe(true);
            }
          });
        });
      });

      // Snapping each dot on its own can break the glyph's symmetry, so a quarter turn ends a pixel off
      // where it started and the loop jumps on restart.
      describe.each(AVATAR_GLYPH_NAMES)('%s turning groups', (glyph) => {
        it.each(Object.keys(PX))('should map onto themselves after a quarter turn at size %s', (size) => {
          const perUnit = PX[size] / AVATAR_GLYPH_VIEWBOX;
          const centre = 18;
          const { groups } = getGlyphRender(glyph, size);
          groups.filter((group) => ['turn', 'counter', 'fold-turn'].includes(group.role)).forEach((group) => {
            const pixels = group.dots.map((dot) => [(dot.x - centre) * perUnit, (dot.y - centre) * perUnit]);
            const key = ([x, y]) => `${Math.round(x * 1000)},${Math.round(y * 1000)}`;
            const dotSet = new Set(pixels.map(key));
            pixels.forEach(([x, y]) => {
              expect(dotSet.has(key([-y, x]))).toBe(true);
            });
          });
        });
      });

      it.each(Object.keys(PX))('should use an even pixel width at size %s', (size) => {
        const { side } = getGlyphRender('ring-turn', size);
        expect(Math.round(side * PX[size] / AVATAR_GLYPH_VIEWBOX) % 2).toBe(0);
      });

      it('should leave the full glyph unsnapped at size 400', () => {
        expect(getGlyphRender('ring-turn', 400).side).toBe(4);
      });
    });

    it('should ignore presence, group, image, full name, icon only and the icon slot', () => {
      const glyphAvatar = mount(DtAvatar, {
        props: {
          glyph: 'ring-turn',
          seed: 'agent-1',
          presence: 'active',
          group: 5,
          imageSrc: MOCK_IMAGE_SOURCE,
          imageAlt: '',
          fullName: 'Sarah Agent',
          iconOnly: true,
        },
        slots: { icon: MOCK_ICON_SLOT },
        global: { components: { DtIconUser } },
      });
      expect(glyphAvatar.find('[data-qa="dt-presence"]').exists()).toBe(false);
      expect(glyphAvatar.find('[data-qa="dt-avatar-count"]').exists()).toBe(false);
      expect(glyphAvatar.find('[data-qa="dt-avatar-image"]').exists()).toBe(false);
      expect(glyphAvatar.find('.d-avatar__initials').exists()).toBe(false);
      expect(glyphAvatar.find('[data-qa="dt-avatar-icon"]').exists()).toBe(false);
      expect(glyphAvatar.find('[data-qa="dt-avatar-glyph"]').exists()).toBe(true);
      expect(glyphAvatar.classes()).not.toContain('d-avatar--group');
      expect(glyphAvatar.classes()).not.toContain('d-avatar--icon-only');
      // keeps its color, which icon-only and the icon slot would have removed
      expect(glyphAvatar.attributes('data-avatar-family')).toBeDefined();
      expect(glyphAvatar.attributes('data-avatar-variant')).toBeDefined();
    });

    it('should not log when props that glyph ignores are passed', () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => {});
      glyphWrapper({ presence: 'active', group: 5, imageSrc: MOCK_IMAGE_SOURCE });
      expect(error).not.toHaveBeenCalled();
      error.mockRestore();
    });

    it('should still support deactivated, interactive and class props', () => {
      const glyphAvatar = glyphWrapper({ deactivated: true, interactive: true, avatarClass: 'my-avatar' });
      expect(glyphAvatar.classes()).toEqual(expect.arrayContaining(['d-avatar--deactivated', 'd-avatar--clickable', 'my-avatar']));
    });

    describe('Idle ripple', () => {
      it('should give every dot a ripple delay that grows from the centre outwards', () => {
        const glyphAvatar = glyphWrapper({ glyph: 'saltire-turn', size: 500 });
        const delays = glyphAvatar.findAll('.d-avatar__glyph-dot').map(
          (el) => parseFloat(el.attributes('style').match(/--avatar-glyph-ripple-delay:\s*([\d.]+)s/)[1]),
        );
        expect(delays).toHaveLength(9);
        // centre dot (first) starts the wave, the outer ring starts later
        expect(Math.min(...delays)).toBe(delays[0]);
        expect(Math.max(...delays)).toBeGreaterThan(delays[0]);
      });

      it('should keep the explicit ripple times for grid-turn', () => {
        const { groups } = getGlyphRender('grid-turn', '500');
        const all = groups.flatMap((group) => group.dots);
        expect(all.find((d) => d.x === 18 && d.y === 18).ripple).toBe(0.015);
        expect(all.find((d) => d.x === 2 && d.y === 34).ripple).toBe(0.2965);
      });

      it.each(AVATAR_GLYPH_NAMES)('should give every %s dot a ripple start in both versions', (name) => {
        ['200', '500'].forEach((size) => {
          getGlyphRender(name, size).groups.flatMap((group) => group.dots).forEach((glyphDot) => {
            expect(glyphDot.ripple).toBeGreaterThan(0);
            expect(glyphDot.ripple).toBeLessThan(1);
          });
        });
      });

      it('should wrap every dot in its own group so ripple and motion do not compete', () => {
        const glyphAvatar = glyphWrapper({ glyph: 'plus-fold', size: 500 });
        expect(glyphAvatar.findAll('.d-avatar__glyph-dot')).toHaveLength(8);
        expect(glyphAvatar.findAll('.d-avatar__glyph-dot > rect')).toHaveLength(8);
      });

      it('should stagger the first ripple per seed, stable and between 20% and 100% of the interval', () => {
        const first = getGlyphIdleDelay('agent-1');
        expect(getGlyphIdleDelay('agent-1')).toBe(first);
        expect(getGlyphIdleDelay('agent-2')).not.toBe(first);
        ['a', 'agent-1', 'agent-2', 'xyz', ''].forEach((seed) => {
          expect(getGlyphIdleDelay(seed)).toBeGreaterThanOrEqual(AVATAR_GLYPH_IDLE_SECONDS * 0.2);
          expect(getGlyphIdleDelay(seed)).toBeLessThanOrEqual(AVATAR_GLYPH_IDLE_SECONDS);
        });
      });

      it('should set the idle delay on the avatar', () => {
        const glyphAvatar = glyphWrapper({ seed: 'agent-1' });
        expect(glyphAvatar.attributes('style')).toContain(`--avatar-glyph-idle-delay: ${getGlyphIdleDelay('agent-1')}s`);
      });

      it('should not set an idle delay on regular avatars', () => {
        const regular = mount(DtAvatar, { props: { fullName: 'Jaqueline Nackos', seed: 'x' } });
        expect(regular.attributes('style') ?? '').not.toContain('--avatar-glyph-idle-delay');
      });
    });

    it.each([
      [100, 8, 4],
      // Snapped to an even number of whole pixels: 6 units is 2.25 px at 24 px wide and 2.6 px at 28 px wide.
      [200, 32 / 6, 4],
      [250, 128 / 28, 4],
      [300, 5, 8],
      [400, 4, 8],
      [900, 4, 8],
    ])('should draw size %s with %s-unit-wide dots and %s dots', (size, side, dots) => {
      const glyphAvatar = glyphWrapper({ size });
      const rects = glyphAvatar.findAll('.d-avatar__glyph rect');
      expect(rects).toHaveLength(dots);
      expect(Number(rects[0].attributes('width'))).toBeCloseTo(side, 6);
    });

    it('should return null for an unknown glyph', () => {
      expect(getGlyphRender('nope', 300)).toBeNull();
    });

    it('should ship five glyphs', () => {
      expect(AVATAR_GLYPH_NAMES).toEqual(['plus-fold', 'ring-turn', 'ring-hand-off', 'grid-turn', 'saltire-turn']);
    });

    // Glyphs that draw the same dots at a size can't be told apart there. Only Ring turn and Ring hand-off
    // are allowed to, and only at the small sizes (a 3 x 3 grid fits four turn-symmetric shapes).
    it.each(['100', '150', '200', '250', '300', '400', '900'])(
      'should draw a different shape for each glyph at size %s, except Ring turn and Ring hand-off when small',
      (size) => {
        const byShape = {};
        AVATAR_GLYPH_NAMES.forEach((name) => {
          const shape = getGlyphRender(name, size).groups
            .flatMap((group) => group.dots)
            .map((glyphDot) => `${Math.round(glyphDot.x * 100)},${Math.round(glyphDot.y * 100)}`)
            .sort()
            .join(' ');
          byShape[shape] = [...(byShape[shape] ?? []), name];
        });
        const shared = Object.values(byShape).filter((names) => names.length > 1);
        expect(shared).toEqual(Number(size) <= 250 ? [['ring-turn', 'ring-hand-off']] : []);
      },
    );

    describe.each(AVATAR_GLYPH_NAMES)('%s', (name) => {
      // Outer dots may overshoot the 36-unit glyph box slightly (larger dots at small sizes), but must stay in the avatar.
      it('should keep every dot inside the avatar at every size', () => {
        ['100', '200', '300', '500', '900'].forEach((size) => {
          const { side, groups } = getGlyphRender(name, size);
          groups.flatMap((group) => group.dots).forEach(({ x, y }) => {
            [x, y].forEach((value) => {
              expect(AVATAR_GLYPH_OFFSET + value - side / 2).toBeGreaterThanOrEqual(0);
              expect(AVATAR_GLYPH_OFFSET + value + side / 2).toBeLessThanOrEqual(AVATAR_GLYPH_VIEWBOX);
            });
          });
        });
      });

      it('should only use known group roles', () => {
        const roles = Object.values(AVATAR_GLYPH_ROLES);
        ['100', '500'].forEach((size) => {
          getGlyphRender(name, size).groups.forEach((group) => expect(roles).toContain(group.role));
        });
      });

      it('should draw between 3 and 5 dots small and never overlap two dots', () => {
        const small = getGlyphRender(name, '200');
        expect(small.groups.flatMap((group) => group.dots).length).toBeGreaterThanOrEqual(3);
        expect(small.groups.flatMap((group) => group.dots).length).toBeLessThanOrEqual(5);

        const { side, groups } = getGlyphRender(name, '500');
        const all = groups.flatMap((group) => group.dots);
        all.forEach((a, i) => all.slice(i + 1).forEach((b) => {
          expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(side);
        }));
      });

      it('should render at every size without error', () => {
        [100, 150, 200, 250, 300, 400, 500, 600, 700, 800, 900].forEach((size) => {
          const glyphAvatar = glyphWrapper({ glyph: name, size });
          expect(glyphAvatar.findAll('.d-avatar__glyph rect').length).toBeGreaterThan(0);
        });
      });

      it('should keep every hand-off step within the available steps', () => {
        getGlyphRender(name, '500').groups.flatMap((group) => group.dots).forEach((glyphDot) => {
          if (glyphDot.handOff) {
            expect(glyphDot.handOff.step).toBeGreaterThanOrEqual(0);
            expect(glyphDot.handOff.step).toBeLessThan(AVATAR_GLYPH_HAND_OFF_STEPS);
          }
        });
      });
    });

    describe('Motion classes', () => {
      it('should put fold glyph dots in a fold-turn group with a fold class and offset', () => {
        const glyphAvatar = glyphWrapper({ glyph: 'plus-fold', size: 500 });
        expect(glyphAvatar.find('.d-avatar__glyph-fold-turn').exists()).toBe(true);
        const folded = glyphAvatar.findAll('.d-avatar__glyph-fold');
        expect(folded).toHaveLength(8);
        expect(folded[0].attributes('style')).toContain('--avatar-glyph-dx');
        expect(folded[0].attributes('style')).toContain('--avatar-glyph-dy');
      });

      it('should give each hand-off dot its own step class, in order', () => {
        const glyphAvatar = glyphWrapper({ glyph: 'ring-hand-off', size: 500 });
        for (let step = 0; step < AVATAR_GLYPH_HAND_OFF_STEPS; step++) {
          expect(glyphAvatar.findAll(`.d-avatar__glyph-hand-off-${step}`)).toHaveLength(1);
        }
      });

      it('should hold the centre dot of ring-hand-off still', () => {
        const glyphAvatar = glyphWrapper({ glyph: 'ring-hand-off', size: 500 });
        expect(glyphAvatar.findAll('.d-avatar__glyph rect')).toHaveLength(9);
        expect(glyphAvatar.findAll('[class*="d-avatar__glyph-hand-off-"]')).toHaveLength(8);
      });

      it('should turn the ring-turn rings opposite ways', () => {
        const glyphAvatar = glyphWrapper({ glyph: 'ring-turn', size: 500 });
        expect(glyphAvatar.findAll('.d-avatar__glyph-turn')).toHaveLength(1);
        expect(glyphAvatar.findAll('.d-avatar__glyph-counter')).toHaveLength(1);
      });

      it('should turn only the edge dots of grid-turn and the inner diagonals of saltire-turn', () => {
        expect(glyphWrapper({ glyph: 'grid-turn', size: 500 }).findAll('.d-avatar__glyph-turn rect')).toHaveLength(4);
        expect(glyphWrapper({ glyph: 'saltire-turn', size: 500 }).findAll('.d-avatar__glyph-turn rect')).toHaveLength(4);
      });

      it('should not add motion classes to the small versions of hand-off glyphs', () => {
        const glyphAvatar = glyphWrapper({ glyph: 'ring-hand-off', size: 200 });
        expect(glyphAvatar.findAll('[class*="d-avatar__glyph-hand-off-"]')).toHaveLength(0);
        expect(glyphAvatar.findAll('.d-avatar__glyph-turn')).toHaveLength(1);
      });
    });
  });
});

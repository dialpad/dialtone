import { expect } from 'vitest';
import { shouldExclude, shouldDisable, shouldClear, getDisabledValues, getHiddenValues } from './exclusion_rules';
import { computeDisabledMembers } from './variant_state';
import variantsAvatar from '@/src/variants/variants_avatar';
import variantsBadge from '@/src/variants/variants_badge';
import variantsBox, { INSET_PROPS } from '@/src/variants/variants_box';
import variantsButton from '@/src/variants/variants_button';
import variantsChip from '@/src/variants/variants_chip';
import variantsItemLayout from '@/src/variants/variants_item_layout';
import variantsLink from '@/src/variants/variants_link';
import variantsPopover from '@/src/variants/variants_popover';
import variantsSlider from '@/src/variants/variants_slider';
import variantsSplitButton from '@/src/variants/variants_split_button';
import variantsTabGroup from '@/src/variants/variants_tab_group';
import variantsText from '@/src/variants/variants_text';

const EQUALITY_RULE = { when: { kind: 'body' }, disableValues: { props: { size: ['500'] } } };
const PREDICATE_RULE = { when: { kind: v => v !== 'headline' }, disableValues: { props: { size: ['500'] } } };
const HIDE_RULE = { when: { kind: 'count' }, hide: { props: ['decoration'] } };
const DISABLE_RULE = { when: { kind: 'count' }, disable: { props: ['decoration'] } };
const CLEAR_RULE = { when: { kind: 'outlined' }, clear: { props: ['borderColor'] } };
const SLOT_CLEAR_RULE = { whenSlots: { startIcon: '' }, clear: { props: ['iconSize'] } };

function expectDisabledAndCleared (memberName, exclusionRules, propValues = {}, slotValues = {}) {
  expect(shouldDisable(memberName, 'props', exclusionRules, propValues, slotValues)).toBe(true);
  expect(shouldClear(memberName, 'props', exclusionRules, propValues, slotValues)).toBe(true);
}

function expectEnabled (memberName, exclusionRules, propValues = {}, slotValues = {}) {
  expect(shouldDisable(memberName, 'props', exclusionRules, propValues, slotValues)).toBe(false);
  expect(shouldClear(memberName, 'props', exclusionRules, propValues, slotValues)).toBe(false);
}

describe('exclusion_rules', function () {
  describe('DtChip variant exclusions', function () {
    const rules = variantsChip.exclusions;

    it('should keep showClose available on static and interactive chips', function () {
      expect(shouldDisable('showClose', 'props', rules, { interactive: false })).toBe(false);
      expect(shouldDisable('showClose', 'props', rules, { interactive: true })).toBe(false);
    });

    it('should keep subtle and interactive from being combined', function () {
      expect(getDisabledValues('emphasis', rules, { interactive: true }).has('subtle')).toBe(true);
      expect(shouldClear('emphasis', 'props', rules, { interactive: true, emphasis: 'subtle' })).toBe(true);
      expect(shouldClear('emphasis', 'props', rules, { interactive: true, emphasis: 'strong' })).toBe(false);
      expect(shouldDisable('interactive', 'props', rules, { emphasis: 'subtle' })).toBe(true);
    });
  });

  describe('getHiddenValues', function () {
    it('should collect values from hideValues rules whose conditions match', function () {
      const rule = { when: { kind: 'body' }, hideValues: { props: { size: ['500', 600] } } };

      expect(getHiddenValues('size', [rule], { kind: 'body' })).toEqual(new Set(['500', '600']));
      expect(getHiddenValues('size', [rule], { kind: 'headline' }).size).toBe(0);
    });

    it('should not treat disableValues as hidden', function () {
      expect(getHiddenValues('size', [EQUALITY_RULE], { kind: 'body' }).size).toBe(0);
    });
  });

  describe('getDisabledValues', function () {
    it('should return empty Set when no rules', function () {
      expect(getDisabledValues('size', [], { kind: 'body' }).size).toBe(0);
    });

    it('should return empty Set when rules is undefined', function () {
      expect(getDisabledValues('size', undefined, { kind: 'body' }).size).toBe(0);
    });

    it('should contain value when equality condition matches', function () {
      expect(getDisabledValues('size', [EQUALITY_RULE], { kind: 'body' }).has('500')).toBe(true);
    });

    it('should return empty Set when equality condition does not match', function () {
      expect(getDisabledValues('size', [EQUALITY_RULE], { kind: 'headline' }).size).toBe(0);
    });

    it('should contain value when predicate condition matches', function () {
      expect(getDisabledValues('size', [PREDICATE_RULE], { kind: 'body' }).has('500')).toBe(true);
    });

    it('should return empty Set when predicate condition does not match', function () {
      expect(getDisabledValues('size', [PREDICATE_RULE], { kind: 'headline' }).size).toBe(0);
    });

    it('should union disabled values across multiple matching rules', function () {
      const rules = [
        { when: { kind: 'body' }, disableValues: { props: { size: ['500'] } } },
        { when: { kind: 'body' }, disableValues: { props: { size: ['600'] } } },
      ];
      expect(getDisabledValues('size', rules, { kind: 'body' }).size).toBe(2);
    });

    it('should coerce numeric values to strings', function () {
      const rules = [
        { when: { kind: 'body' }, disableValues: { props: { size: [500] } } },
      ];
      expect(getDisabledValues('size', rules, { kind: 'body' }).has('500')).toBe(true);
    });

    it('should return empty Set for a prop not in disableValues', function () {
      expect(getDisabledValues('tone', [EQUALITY_RULE], { kind: 'body' }).size).toBe(0);
    });

    it('should ignore rules that only have hide', function () {
      expect(getDisabledValues('decoration', [HIDE_RULE], { kind: 'count' }).size).toBe(0);
    });

  });

  describe('shouldExclude', function () {
    it('should return false when no rules', function () {
      expect(shouldExclude('size', 'props', [], {})).toBe(false);
    });

    it('should return true when condition matches and member is in hide list', function () {
      expect(shouldExclude('decoration', 'props', [HIDE_RULE], { kind: 'count' })).toBe(true);
    });

    it('should return false when condition does not match', function () {
      expect(shouldExclude('decoration', 'props', [HIDE_RULE], { kind: 'label' })).toBe(false);
    });

    it('should return false when member is not in hide list', function () {
      expect(shouldExclude('size', 'props', [HIDE_RULE], { kind: 'count' })).toBe(false);
    });
  });

  describe('shouldDisable', function () {
    it('should return false when no rules', function () {
      expect(shouldDisable('size', 'props', [], {})).toBe(false);
    });

    it('should return true when condition matches and member is in disable list', function () {
      expect(shouldDisable('decoration', 'props', [DISABLE_RULE], { kind: 'count' })).toBe(true);
    });

    it('should treat hide rules as disable rules for backwards compatibility', function () {
      expect(shouldDisable('decoration', 'props', [HIDE_RULE], { kind: 'count' })).toBe(true);
    });

    it('should default DtBadge to the status kind', function () {
      expect(variantsBadge.defaults.props.kind.initialValue).toBe('status');
      expect(variantsBadge.defaults.props.variant.initialValue).toBe('neutral');
    });

    it('should only list the variants of the selected DtBadge kind', function () {
      const hidden = kind => getHiddenValues('variant', variantsBadge.exclusions, { kind });

      expect(hidden('status').has('neutral')).toBe(false);
      expect(hidden('status').has('count')).toBe(true);
      expect(hidden('counter').has('mention')).toBe(false);
      expect(hidden('counter').has('critical')).toBe(true);
      expect(hidden('release').has('pre-release')).toBe(false);
      expect(hidden('release').has('neutral')).toBe(true);
      expect(hidden('lifecycle').has('published')).toBe(false);
      expect(hidden('lifecycle').has('pre-release')).toBe(true);
    });

    it('should clear a DtBadge variant that does not belong to the selected kind', function () {
      const clears = values => shouldClear('variant', 'props', variantsBadge.exclusions, values);

      expect(clears({ kind: 'counter', variant: 'neutral' })).toBe(true);
      expect(clears({ kind: 'counter', variant: 'mention' })).toBe(false);
    });

    it('should disable DtBadge icon size when no start or end icon is provided', function () {
      expect(shouldDisable('iconSize', 'props', variantsBadge.exclusions, {
        startIcon: '',
        endIcon: '',
      })).toBe(false);
      expect(shouldDisable('iconSize', 'props', variantsBadge.exclusions, {}, {
        startIcon: '',
        endIcon: '',
      })).toBe(true);
      expect(shouldDisable('iconSize', 'props', variantsBadge.exclusions, {}, {
        startIcon: '<dt-icon-lock :size="iconSize" />',
        endIcon: '',
      })).toBe(false);
    });

    it('should disable DtBadge icon class props when their slots are empty', function () {
      const empty = { startIcon: '', endIcon: '' };
      const slots = { startIcon: '<dt-icon-lock :size="iconSize" />', endIcon: '' };
      const disabled = (prop, values) => shouldDisable(prop, 'props', variantsBadge.exclusions, {}, values);

      expect(disabled('startIconClass', empty)).toBe(true);
      expect(disabled('startIconClass', slots)).toBe(false);
      expect(disabled('endIconClass', slots)).toBe(true);
    });

    it('should disable DtBadge leading and trailing class props when their slots are empty', function () {
      const empty = { leading: '', trailing: '' };
      const slots = { leading: '<dt-badge />', trailing: '' };
      const disabled = (prop, values) => shouldDisable(prop, 'props', variantsBadge.exclusions, {}, values);

      expect(disabled('leadingClass', empty)).toBe(true);
      expect(disabled('leadingClass', slots)).toBe(false);
      expect(disabled('trailingClass', slots)).toBe(true);
    });
  });

  describe('shouldClear', function () {
    it('should return false when no rules', function () {
      expect(shouldClear('borderColor', 'props', [], {})).toBe(false);
    });

    it('should return true when condition matches and member is in clear list', function () {
      expect(shouldClear('borderColor', 'props', [CLEAR_RULE], { kind: 'outlined' })).toBe(true);
    });

    it('should return false when condition does not match', function () {
      expect(shouldClear('borderColor', 'props', [CLEAR_RULE], { kind: 'default' })).toBe(false);
    });

    it('should evaluate slot conditions before clearing', function () {
      expect(shouldClear('iconSize', 'props', [SLOT_CLEAR_RULE], {}, { startIcon: '' })).toBe(true);
      expect(shouldClear('iconSize', 'props', [SLOT_CLEAR_RULE], {}, {
        startIcon: '<dt-icon-lock :size="iconSize" />',
      })).toBe(false);
    });
  });

  describe('conditional prop exclusions', function () {
    it.each([
      ['always', false],
      ['tooltip', true],
      ['never', true],
    ])('should disable DtSlider readoutClass for readout=%s: %s', function (readout, disabled) {
      expect(shouldDisable('readoutClass', 'props', variantsSlider.exclusions, { readout })).toBe(disabled);
      expect(shouldDisable('bodyClass', 'props', variantsSlider.exclusions, { readout })).toBe(false);
    });

    it('should keep DtBox inset props inactive unless position is set and non-static', function () {
      expect.hasAssertions();
      INSET_PROPS.forEach(prop => {
        expectDisabledAndCleared(prop, variantsBox.exclusions);
        expectDisabledAndCleared(prop, variantsBox.exclusions, { position: 'static' });
        expectEnabled(prop, variantsBox.exclusions, { position: 'relative' });
      });
    });
  });

  describe('deprecated component prop exclusions', function () {
    it('should keep DtText kind inactive when variant is set', function () {
      expect.hasAssertions();
      expectDisabledAndCleared('kind', variantsText.exclusions, { variant: 'body-md' });
      expectEnabled('kind', variantsText.exclusions, { variant: null });
    });

    it('should keep DtButton link-only deprecated props inactive outside link mode', function () {
      expect.hasAssertions();
      ['underline', 'linkInverted'].forEach(prop => {
        expectDisabledAndCleared(prop, variantsButton.exclusions, { link: false });
        expectEnabled(prop, variantsButton.exclusions, { link: true });
      });
      expectDisabledAndCleared('underline', variantsButton.exclusions, { link: true, linkUnderline: false });
    });

    it('should keep DtButton legacy icon props inactive outside the legacy icon slot path', function () {
      expect.hasAssertions();
      ['iconPosition', 'iconClass'].forEach(prop => {
        expectDisabledAndCleared(prop, variantsButton.exclusions, { link: false }, { icon: '' });
        expectDisabledAndCleared(prop, variantsButton.exclusions, { link: true }, { icon: '<dt-icon />' });
        expectDisabledAndCleared(prop, variantsButton.exclusions, { link: false }, {
          icon: '<dt-icon />',
          startIcon: '<dt-icon />',
        });
        expectEnabled(prop, variantsButton.exclusions, { link: false }, { icon: '<dt-icon />' });
      });
    });

    it('should keep DtAvatar deprecated aliases inactive when replacements are active', function () {
      expect.hasAssertions();
      ['seed', 'family', 'variant'].forEach(prop => {
        expectDisabledAndCleared('color', variantsAvatar.exclusions, { [prop]: prop === 'seed' ? 'user-id' : 1 });
      });
      expectDisabledAndCleared('color', variantsAvatar.exclusions, { iconOnly: true });
      expectDisabledAndCleared('color', variantsAvatar.exclusions, {}, { icon: '<dt-icon />' });
      expectDisabledAndCleared('clickable', variantsAvatar.exclusions, { interactive: true });
      expectEnabled('clickable', variantsAvatar.exclusions, { interactive: false });
    });

    it('should keep simple deprecated aliases inactive when their replacements are active', function () {
      expect.hasAssertions();
      expectDisabledAndCleared('kind', variantsLink.exclusions, { tone: 'critical' });
      expectDisabledAndCleared('externalAnchor', variantsPopover.exclusions, {
        externalAnchorElement: document.createElement('button'),
      });
      expectDisabledAndCleared('tabListClass', variantsTabGroup.exclusions, { tabsClass: 'd-w100p' });
    });

    it('should keep the DtTabGroup More menu props and slots inactive unless overflow is menu', function () {
      expect.hasAssertions();
      expectDisabledAndCleared('overflowClass', variantsTabGroup.exclusions, { overflow: 'scroll' });
      expectDisabledAndCleared('overflowMenuProps', variantsTabGroup.exclusions, {});
      expectEnabled('overflowItemClass', variantsTabGroup.exclusions, { overflow: 'menu' });
      expect([
        shouldDisable('overflowItem', 'slots', variantsTabGroup.exclusions, { overflow: 'scroll' }, {}),
        shouldDisable('overflowItem', 'slots', variantsTabGroup.exclusions, { overflow: 'menu' }, {}),
      ]).toEqual([true, false]);
    });

    it('should keep the DtTabGroup overflow prop enabled when its menu slots are off', function () {
      const info = {
        exclusions: variantsTabGroup.exclusions,
        props: [{ name: 'overflow' }, { name: 'overflowClass' }],
        slots: [{ name: 'overflow' }, { name: 'overflowItem' }],
      };

      expect([...computeDisabledMembers(info, { overflow: 'scroll' }, {})].sort())
        .toEqual(['overflowClass', 'overflowItem']);
    });

    it('should keep DtItemLayout deprecated class aliases inactive', function () {
      expect.hasAssertions();
      expectDisabledAndCleared('leftClass', variantsItemLayout.exclusions, {}, { start: '', left: '' });
      expectDisabledAndCleared('leftClass', variantsItemLayout.exclusions, { startClass: 'd-px-100' }, {
        start: '<dt-icon />',
      });
      expectEnabled('leftClass', variantsItemLayout.exclusions, {}, { left: '<dt-icon />' });

      expectDisabledAndCleared('bottomClass', variantsItemLayout.exclusions, {}, { blockEnd: '', bottom: '' });
      expectDisabledAndCleared('bottomClass', variantsItemLayout.exclusions, { blockEndClass: 'd-px-100' }, {
        blockEnd: '<dt-badge />',
      });
      expectEnabled('bottomClass', variantsItemLayout.exclusions, {}, { bottom: '<dt-badge />' });

      expectDisabledAndCleared('rightClass', variantsItemLayout.exclusions, {}, { end: '', right: '' });
      expectDisabledAndCleared('rightClass', variantsItemLayout.exclusions, { endClass: 'd-px-100' }, {
        end: '<dt-icon />',
      });
      expectEnabled('rightClass', variantsItemLayout.exclusions, {}, { right: '<dt-icon />' });
    });

    it('should keep DtSplitButton deprecated aliases inactive when replacements are active', function () {
      expect.hasAssertions();
      [
        ['alphaActive', { startActive: true }],
        ['alphaAriaLabel', { startAriaLabel: 'Place call' }],
        ['alphaIconPosition', { startIconPosition: 'right' }],
        ['alphaLeadingClass', { startLeadingClass: 'd-pis-100' }],
        ['alphaTrailingClass', { startTrailingClass: 'd-pie-100' }],
        ['alphaLabelClass', { startLabelClass: 'd-fc-critical' }],
        ['alphaDisabled', { startDisabled: true }],
        ['alphaLoading', { startLoading: true }],
        ['alphaTooltipText', { startTooltipText: 'Place call' }],
        ['omegaActive', { endActive: true }],
        ['omegaAriaLabel', { endAriaLabel: 'More options' }],
        ['omegaDisabled', { endDisabled: true }],
        ['omegaId', { endId: 'more-options' }],
        ['omegaTooltipText', { endTooltipText: 'More options' }],
      ].forEach(([prop, values]) => {
        expectDisabledAndCleared(prop, variantsSplitButton.exclusions, values);
      });
    });

    it('should keep DtSplitButton deprecated aliases inactive outside their slot paths', function () {
      expect.hasAssertions();
      expectDisabledAndCleared('alphaIconPosition', variantsSplitButton.exclusions, {}, {
        startIcon: '',
        alphaIcon: '',
        startEndIcon: '',
      });
      expectDisabledAndCleared('alphaIconPosition', variantsSplitButton.exclusions, {}, {
        startIcon: '<dt-icon />',
        startEndIcon: '<dt-icon />',
      });
      expectEnabled('alphaIconPosition', variantsSplitButton.exclusions, {}, {
        alphaIcon: '<dt-icon />',
        startEndIcon: '',
      });

      ['alphaLeadingClass', 'alphaTrailingClass', 'alphaLabelClass'].forEach(prop => {
        expectDisabledAndCleared(prop, variantsSplitButton.exclusions, {}, {
          default: prop === 'alphaLabelClass' ? '' : 'Label',
          leading: prop === 'alphaLeadingClass' ? '' : '<dt-badge />',
          trailing: prop === 'alphaTrailingClass' ? '' : '<dt-badge />',
        });
      });

      ['omegaActive', 'omegaAriaLabel', 'omegaDisabled', 'omegaId', 'omegaTooltipText'].forEach(prop => {
        expectDisabledAndCleared(prop, variantsSplitButton.exclusions, {}, { end: '<dt-button />' });
        expectDisabledAndCleared(prop, variantsSplitButton.exclusions, {}, { omega: '<dt-button />' });
      });
    });
  });
});

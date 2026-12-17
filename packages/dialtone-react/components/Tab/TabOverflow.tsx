import {
  Children,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type Ref,
} from 'react';
import { cx, type ClassValue } from '../../common/cx';
import { devWarn } from '../../common/dev';
import { useI18n } from '../../common/localization';
import { hasContent, renderSlot, type SlotProp } from '../../common/slots';
import { DtButton, BUTTON_ICON_SIZES, type ButtonSize, type DtButtonProps } from '../Button';
import { plainMessage, readVisibleText } from '../../common/overflow-row';
import { TabGroupContext, TabOverflowTriggerContext } from './TabGroupContext';

/** What every DtTabOverflow slot gets. */
export interface DtTabOverflowSlotScope {
  /** The icon size matching the trigger's size. */
  iconSize: string | undefined;
  /** How many tabs are in the menu. */
  count: number;
  /** Whether the menu is open. */
  open: boolean;
}

/**
 * Other attributes go to the trigger's DtButton, as Vue's `$attrs` do (a consumer's `data-qa` replaces its own).
 * aria-label and aria-labelledby stay out: the icon-only and hidden-name logic reads `ariaLabel`, so it's the only way in.
 */
export type DtTabOverflowProps = DtTabOverflowOwnProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof DtTabOverflowOwnProps | 'aria-label' | 'aria-labelledby'>;

interface DtTabOverflowOwnProps {
  /**
   * Replaces the whole accessible name (aria-label). Required when the trigger has no visible text, as an icon-only
   * (kebab) trigger does; include the hidden count, for example "More tabs, 6 hidden". Without a default slot, the
   * trigger then shows only its icon.
   */
  ariaLabel?: string;

  /** Additional class name for the label (default slot) container. */
  labelClass?: ClassValue;

  /** Additional class name for the start icon container. */
  startIconClass?: ClassValue;

  /** Additional class name for the end icon container. */
  endIconClass?: ClassValue;

  /** Additional class name for the block-start icon container (aka above the label). */
  blockStartIconClass?: ClassValue;

  /** Additional class name for the block-end icon container (aka below the label). */
  blockEndIconClass?: ClassValue;

  /** Additional class name for the leading container. */
  leadingClass?: ClassValue;

  /** Additional class name for the trailing container. */
  trailingClass?: ClassValue;

  /** The visible text. Defaults to "More", localized. */
  children?: SlotProp<DtTabOverflowSlotScope>;

  /** An icon above the label (block-start). */
  blockStartIcon?: SlotProp<DtTabOverflowSlotScope>;

  /** An icon at the start (aka left) of the trigger. */
  startIcon?: SlotProp<DtTabOverflowSlotScope>;

  /** An icon at the end (aka right) of the trigger. */
  endIcon?: SlotProp<DtTabOverflowSlotScope>;

  /** An icon below the label (block-end). */
  blockEndIcon?: SlotProp<DtTabOverflowSlotScope>;

  /** Content before the start icon, such as a badge. */
  leading?: SlotProp<DtTabOverflowSlotScope>;

  /** Content after the end icon, such as a count badge for the hidden tabs' unread total. */
  trailing?: SlotProp<DtTabOverflowSlotScope>;

  /** The trigger's `<button>`. */
  ref?: Ref<HTMLButtonElement>;
}

/**
 * The More trigger of a DtTabGroup with overflow="menu": drawn like a tab, announced as a menu button. Put one in the
 * group's `overflow` slot to change what More shows; without one, the group shows "More" with a chevron.
 * @see https://dialtone.dialpad.com/components/tabs.html
 */
export function DtTabOverflow ({
  // Vue's resolved name falls back to the deprecated label's default, ''.
  ariaLabel = '',
  labelClass = '',
  startIconClass = '',
  endIconClass = '',
  blockStartIconClass = '',
  blockEndIconClass = '',
  leadingClass = '',
  trailingClass = '',
  children,
  blockStartIcon,
  startIcon,
  endIcon,
  blockEndIcon,
  leading,
  trailing,
  ref,
  className: attrsClassName,
  onClick: attrsOnClick,
  ...attrs
}: DtTabOverflowProps) {
  const i18n = useI18n();

  // From the group: the hidden count, the menu's state and the toggle. Absent outside a group with overflow="menu".
  const trigger = useContext(TabOverflowTriggerContext);
  const { groupContext } = useContext(TabGroupContext);
  // Once per instance: neither a re-render nor StrictMode repeats it.
  const warned = useRef(false);
  useEffect(() => {
    if (trigger || warned.current) return;
    warned.current = true;
    devWarn('DtTabOverflow: use it inside the #overflow slot of a DtTabGroup with overflow="menu".');
  }, [trigger]);

  const count = trigger?.count ?? 0;
  const open = Boolean(trigger?.open);
  // As an unselected tab of the same group (DtTab's buttonKind and buttonSize).
  const buttonKind = groupContext.outlined && groupContext.kind !== 'muted' ? 'default' : 'muted';
  const buttonSize = (trigger?.size === 'default' ? undefined : trigger?.size) as ButtonSize | undefined;
  // The legacy `default` size is 300.
  const iconSize = BUTTON_ICON_SIZES[String(buttonSize ?? 300) as keyof typeof BUTTON_ICON_SIZES];
  const slotProps: DtTabOverflowSlotScope = { iconSize, count, open };

  // When only More shows, the default trigger shows the selected tab's start icon too (decorative: the name is the
  // same), as the tab does.
  const collapsedTab = children !== undefined ? null : trigger?.collapsedTab;
  const collapsedIconSlot = collapsedTab?.slots.startIcon ?? null;
  const hasCollapsedIcon = collapsedIconSlot !== null && collapsedIconSlot !== undefined;

  // "More", or when only More shows, the selected tab's label.
  const defaultText = trigger?.collapsedText || i18n.$t('DIALTONE_TAB_OVERFLOW_TRIGGER_TEXT');

  // Text shows unless the trigger is icon-only: an aria-label and no default slot.
  // Checked at each render, with the slot's own props: a default slot can depend on the count, or on the consumer's
  // state.
  const renderedDefault = renderSlot(children, slotProps);
  const hasVisibleText = !ariaLabel || hasContent(renderedDefault);

  // The visible text, read from what rendered, skipping anything marked aria-hidden inside it (a visible count).
  const visibleTextEl = useRef<HTMLSpanElement>(null);
  const [visibleText, setVisibleText] = useState('');
  useLayoutEffect(() => {
    const text = readVisibleText(visibleTextEl.current);
    if (text !== visibleText) setVisibleText(text);
  });

  const hiddenName = (() => {
    const text = visibleText || defaultText;
    if (trigger?.collapsedName) return trigger.collapsedName;
    // Before the group has measured (a server render), the count isn't known.
    if (trigger?.pending) return text;
    return plainMessage(i18n.$t('DIALTONE_TAB_OVERFLOW_TRIGGER_NAME', { text, count }));
  })();

  const withScope = (slot: SlotProp<DtTabOverflowSlotScope>) => () => renderSlot(slot, slotProps);

  return (
    <DtButton
      importance="clear"
      kind={buttonKind}
      size={buttonSize}
      active={open}
      disabled={trigger?.disabled}
      aria-label={ariaLabel || undefined}
      aria-haspopup={trigger ? 'menu' : undefined}
      aria-expanded={trigger ? open : undefined}
      aria-controls={open ? trigger?.controls : undefined}
      labelClass={labelClass}
      startIconClass={startIconClass}
      endIconClass={endIconClass}
      blockStartIconClass={blockStartIconClass}
      blockEndIconClass={blockEndIconClass}
      leadingClass={leadingClass}
      trailingClass={trailingClass}
      data-qa="dt-tab-overflow"
      {...(attrs as DtButtonProps)}
      blockStartIcon={blockStartIcon !== undefined ? withScope(blockStartIcon) : undefined}
      startIcon={startIcon !== undefined
        ? withScope(startIcon)
        : (hasCollapsedIcon ? () => renderSlot(collapsedIconSlot, { iconSize }) : undefined)}
      endIcon={endIcon !== undefined ? withScope(endIcon) : undefined}
      blockEndIcon={blockEndIcon !== undefined ? withScope(blockEndIcon) : undefined}
      leading={leading !== undefined ? renderSlot(leading, slotProps) : undefined}
      trailing={trailing !== undefined ? renderSlot(trailing, slotProps) : undefined}
      className={cx('d-tablist__more', attrsClassName)}
      onClick={(event) => {
        // Both run, as Vue's `@click` beside `$attrs`: the toggle first, then the consumer's.
        trigger?.toggle();
        attrsOnClick?.(event as Parameters<NonNullable<typeof attrsOnClick>>[0]);
      }}
      ref={ref}
    >
      {hasVisibleText && (
        <span ref={visibleTextEl} aria-hidden="true">
          {Children.toArray(renderedDefault).length > 0 ? renderedDefault : defaultText}
        </span>
      )}
      {/* The whole name in one hidden run: split runs make Chrome compute "More , 6 hidden tabs". */}
      {!ariaLabel && (
        <span className="d-tablist__more-name" data-qa="dt-tab-overflow-name">{hiddenName}</span>
      )}
    </DtButton>
  );
}

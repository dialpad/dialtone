import {
  DialtoneLocalization,
  DtButton,
  DtChoiceCardGroup,
  DtHovercard,
  DtResizable,
  DtResizablePanel,
  DtScroller,
  DtSegmentedControl,
  setDateLocale,
} from '@dialpad/dialtone-vue';
import type { ResizableSize, ResizablePanelConfig } from '@dialpad/dialtone-vue';
import { DtButton as DtButtonFromSubpath, BUTTON_TYPES } from '@dialpad/dialtone-vue/lib/button';
import { DtSegmentedControl as DtSegmentedControlFromSubpath } from '@dialpad/dialtone-vue/lib/segmented-control';
import { DtModeDirective } from '@dialpad/dialtone-vue/lib/mode-directive';

// @ts-expect-error A component entry must expose only its own runtime exports.
export { DtHovercard as InvalidButtonExport } from '@dialpad/dialtone-vue/lib/button';
// @ts-expect-error Missing component entries must not resolve to the whole library.
export { DtButton as MissingComponentExport } from '@dialpad/dialtone-vue/lib/does-not-exist';
// @ts-expect-error A directive entry must not expose unrelated components.
export { DtButton as InvalidDirectiveExport } from '@dialpad/dialtone-vue/lib/mode-directive';
import * as phone from '@dialpad/dialtone-vue/phone';
import { enUS } from 'date-fns/locale';

setDateLocale(enUS);
// @ts-expect-error Locales are date-fns locale objects, not language codes.
setDateLocale('en-US');

const localization = new DialtoneLocalization('en-US');
const translation: string = localization.$t('DIALTONE_CLOSE');
const attributes: Record<string, string> = localization.$ta('DIALTONE_CLOSE');

// @ts-expect-error The optional constructor argument is a locale string.
new DialtoneLocalization(123);

declare const hovercard: InstanceType<typeof DtHovercard>;
hovercard.show();
hovercard.hide();
// @ts-expect-error Exposed methods must retain their function types.
hovercard.show('unexpected argument');

declare const resizable: InstanceType<typeof DtResizable>;
resizable.resizePanel('first', 100);
resizable.collapsePanel('first', true, { isAutoCollapse: true });
// @ts-expect-error Pixel sizes must retain their numeric type.
resizable.resizePanel('first', '100');

const layoutToken: ResizableSize = '500';
const percentage: ResizableSize = '25p';
// @ts-expect-error Raw CSS lengths are not layout tokens.
const cssLength: ResizableSize = '320px';
// @ts-expect-error A token that is not a layout stop is rejected.
const offScaleToken: ResizableSize = '225';

// The props stay loose on Dialtone 10: stops are suggested and any string compiles.
type PanelProps = InstanceType<typeof DtResizablePanel>['$props'];
declare const dynamicSize: string;
const panelProps: PanelProps = { id: 'first', initialSize: '500', userMaxSize: '25p', collapseSize: '0' };
const loosePanelProps: PanelProps = { id: 'first', userMinSize: dynamicSize, systemMaxSize: '320px' };
const panelConfig: ResizablePanelConfig = { id: 'first', initialSize: '25p', userMinSize: dynamicSize };

type ResizableSlot = Parameters<
  NonNullable<typeof resizable.$slots.default>
>[0];
declare const slot: ResizableSlot;
const panelId: string = slot.panels[0].id;
slot.collapsePanel(panelId, false);
// @ts-expect-error The slot's collapse options must be typed too.
slot.collapsePanel(panelId, false, { isAutoCollapse: 'yes' });

// "Nothing selected" is null in single mode, and a reset can emit it.
declare const choiceCardGroup: InstanceType<typeof DtChoiceCardGroup>;
const nothingSelected: typeof choiceCardGroup.$props.modelValue = null;
const selectedPlans: typeof choiceCardGroup.$props.modelValue = ['starter', 'team'];

export type ComponentInstances = [
  InstanceType<typeof DtButton>,
  InstanceType<typeof DtScroller>,
  InstanceType<typeof DtSegmentedControl>,
];
export type ButtonFromSubpath = InstanceType<typeof DtButtonFromSubpath>;
export type SegmentedControlFromSubpath = InstanceType<typeof DtSegmentedControlFromSubpath>;
export { layoutToken, percentage, cssLength, offScaleToken, panelProps, loosePanelProps, panelConfig };
export { translation, attributes, phone, BUTTON_TYPES, DtModeDirective, nothingSelected, selectedPlans };

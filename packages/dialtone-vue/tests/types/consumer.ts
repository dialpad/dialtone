import {
  DialtoneLocalization,
  DtButton,
  DtHovercard,
  DtResizable,
  DtScroller,
  DtSegmentedControl,
  setDateLocale,
} from '@dialpad/dialtone-vue';
import { DtButton as DtButtonFromSubpath } from '@dialpad/dialtone-vue/lib/button';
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

type ResizableSlot = Parameters<
  NonNullable<typeof resizable.$slots.default>
>[0];
declare const slot: ResizableSlot;
const panelId: string = slot.panels[0].id;
slot.collapsePanel(panelId, false);
// @ts-expect-error The slot's collapse options must be typed too.
slot.collapsePanel(panelId, false, { isAutoCollapse: 'yes' });

export type ComponentInstances = [
  InstanceType<typeof DtButton>,
  InstanceType<typeof DtScroller>,
  InstanceType<typeof DtSegmentedControl>,
];
export type ButtonFromSubpath = InstanceType<typeof DtButtonFromSubpath>;
export { translation, attributes, phone };

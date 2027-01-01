import * as allIcons from '@dialpad/dialtone-icons/vue';
import { markRaw } from 'vue';
import { iconExportSuffix } from '@/src/lib/utils';

export function iconNameToComponent (name) {
  if (!name) return null;
  const exportName = `DtIcon${iconExportSuffix(name)}`;
  return allIcons[exportName] ? markRaw(allIcons[exportName]) : null;
}

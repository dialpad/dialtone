import * as allIcons from '@dialpad/dialtone-icons/vue';
import { markRaw } from 'vue';

export function iconNameToComponent (name) {
  if (!name) return null;
  const exportName = 'DtIcon' + name.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join('');
  return allIcons[exportName] ? markRaw(allIcons[exportName]) : null;
}

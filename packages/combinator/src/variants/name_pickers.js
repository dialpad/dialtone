import iconNames from '@dialpad/dialtone-icons/icons.js';
import illustrationNames from '@dialpad/dialtone-icons/illustrations.js';

// Plain data, and copies: the source arrays are the ones the components validate against.
const PICKERS = {
  DtIcon: {
    metadata: {
      codeComponent: {
        prop: 'name',
        prefix: 'dt-icon-',
        exportPrefix: 'DtIcon',
        importFrom: '@dialpad/dialtone-icons/vue',
      },
    },
    props: { name: { values: [...iconNames], picker: 'icon' } },
  },
  DtIllustration: {
    props: { name: { values: [...illustrationNames], picker: 'illustration' } },
  },
};

/** Overlays the name pickers on a variant bank without changing the bank. */
export function applyNamePickers (componentName, variants) {
  const picker = PICKERS[componentName];
  if (!picker) return variants;
  const defaults = variants.defaults ?? {};
  return {
    ...variants,
    defaults: {
      ...defaults,
      metadata: { ...defaults.metadata, ...picker.metadata },
      props: { ...defaults.props, name: { ...defaults.props?.name, ...picker.props.name } },
    },
  };
}

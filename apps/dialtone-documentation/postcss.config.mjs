import postcssResponsiveVariations from '@dialpad/postcss-responsive-variations';

const classes = [
  /\.d-d-(flex|none|block)$/, // Display Flex, None and Block
  /\.d-g-cols[1-4]$/, // Grid columns
  /\.d-w(?:-(?:150|200|350)|50p)$/, // Widths
  /\.d-fs-100$/, // Font sizes
];

export default {
  plugins: [
    postcssResponsiveVariations({ classes, layer: 'dialtone.utilities' }),
  ],
};

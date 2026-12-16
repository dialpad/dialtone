export const createThemeController = ({
  brandImports,
  highContrastImport,
  initialize,
  applyMode,
  applyBrand,
  applyContrast,
}) => {
  const brandLoads = brandImports.map(async ([id, themeImport]) => [id, (await themeImport).default]);
  const baseLoad = brandLoads[brandImports.findIndex(([id]) => id === 'dp')];

  // initDialtoneTheme is the only source of token CSS, so the base theme goes in as soon as it
  // loads: waiting for every other brand would hold the first render until the slowest chunk, and
  // one failed brand chunk would leave Storybook with no tokens.
  const ready = baseLoad.then(([, dp]) => {
    initialize(dp);
  });

  const themesReady = Promise.all([
    ready,
    Promise.all(brandLoads),
    highContrastImport,
  ]).then(([, brandEntries, highContrastModule]) => ({
    brands: Object.fromEntries(brandEntries),
    highContrast: highContrastModule.default,
  }));

  return {
    ready,
    update: ({ mode, brand, highContrast }) => themesReady.then((themes) => {
      applyMode(mode);

      if (themes.brands[brand]) {
        applyBrand(themes.brands[brand]);
      }

      applyContrast(highContrast ? themes.highContrast : null);
    }),
  };
};

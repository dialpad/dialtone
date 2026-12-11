// Each test imports a fresh module, so its once-per-page record starts empty.
const loadWarnDeprecatedProp = async () => {
  vi.resetModules();
  return (await import('./deprecated_prop.js')).warnDeprecatedProp;
};

describe('warnDeprecatedProp', () => {
  let warnSpy;

  beforeEach(() => {
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
    vi.unstubAllEnvs();
  });

  it('warns once per component and prop, whichever spelling the consumer used', async () => {
    const warnDeprecatedProp = await loadWarnDeprecatedProp();

    warnDeprecatedProp('DtCollapsible', { 'aria-labelled-by': 'heading' }, 'ariaLabelledBy', 'ariaLabelledby');
    warnDeprecatedProp('DtCollapsible', { ariaLabelledBy: 'heading' }, 'ariaLabelledBy', 'ariaLabelledby');

    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledWith(
      '[DtCollapsible] ariaLabelledBy is deprecated; use aria-labelledby (ariaLabelledby). ' +
      'ariaLabelledBy will be removed in the next major version.',
    );
  });

  it('stays quiet when only the new name is passed', async () => {
    const warnDeprecatedProp = await loadWarnDeprecatedProp();

    warnDeprecatedProp('DtCollapsible', { 'aria-labelledby': 'heading' }, 'ariaLabelledBy', 'ariaLabelledby');

    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('stays quiet in production', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const warnDeprecatedProp = await loadWarnDeprecatedProp();

    warnDeprecatedProp('DtCollapsible', { ariaLabelledBy: 'heading' }, 'ariaLabelledBy', 'ariaLabelledby');

    expect(warnSpy).not.toHaveBeenCalled();
  });
});

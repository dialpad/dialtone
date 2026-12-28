describe('RequiredGroupMixin import', () => {
  it('leaves the app free to choose the locale afterwards', async () => {
    vi.resetModules();
    await import('@/components/CheckboxGroup');
    await import('@/components/RadioGroup');
    const { DialtoneLocalization } = await import('@/localization');
    expect(new DialtoneLocalization('fr-FR').currentLocale).toBe('fr-FR');
  });
});

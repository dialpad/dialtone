import { expect } from 'vitest';
import { clearTokenCache, resolveTokenValue } from './tokens';
import badgeVariants from '@/src/variants/variants_badge';

describe('tokens', function () {
  afterEach(function () {
    document.documentElement.style.removeProperty('--zi-selected');
    document.documentElement.style.removeProperty('--dt-spacing-100');
    document.documentElement.style.removeProperty('--dt-spacing-100-negative');
    clearTokenCache();
  });

  it('should resolve z-index token values', function () {
    document.documentElement.style.setProperty('--zi-selected', '25');
    clearTokenCache();

    expect(resolveTokenValue('z-index', 'selected')).toBe('25');
  });

  it('should resolve coordinate token values', function () {
    document.documentElement.style.setProperty('--dt-spacing-100', '8px');
    document.documentElement.style.setProperty('--dt-spacing-100-negative', '-8px');
    clearTokenCache();

    expect(resolveTokenValue('coordinate', '100')).toBe('8px');
    expect(resolveTokenValue('coordinate', 'n100')).toBe('-8px');
    expect(resolveTokenValue('coordinate', '50p')).toBe('50%');
    expect(resolveTokenValue('coordinate', 'n100p')).toBe('-100%');
  });

  it('should show Badge typography in pixels and shared text typography as a ratio', function () {
    // jsdom cannot evaluate the compiled var() chains, so these rules stand in for the
    // badge.less size modifiers at default-theme values. In the real CSS only `.d-badge`
    // applies the font metrics, so the selectors require both classes. The page typography
    // below is what the old `typography-size:label` measurement fell back to (16px / 1.6).
    const style = document.createElement('style');
    style.textContent = `
      .d-badge.d-badge--size-100 { font-size: 10px; line-height: 18px; }
      .d-badge.d-badge--size-200 { font-size: 11px; line-height: 20px; }
      .d-badge.d-badge--size-300 { font-size: 12px; line-height: 22px; }
      .d-badge.d-badge--size-400 { font-size: 14px; line-height: 24px; }
      .d-badge.d-badge--size-500 { font-size: 16px; line-height: 28px; }
      .d-text-label.d-text-label--sm { font-size: 11px; line-height: 20px; }
    `;
    document.head.appendChild(style);
    document.body.style.cssText = 'font-size: 16px; line-height: 1.6;';

    try {
      const { tokenCategory } = badgeVariants.defaults.props.size;
      const tooltips = ['100', '200', '300', '400', '500']
        .map(size => resolveTokenValue(tokenCategory, size));

      expect(tooltips).toEqual(['10px / 18px', '11px / 20px', '12px / 22px', '14px / 24px', '16px / 28px']);
      expect(resolveTokenValue('typography-size:label', '200')).toBe('11px / 1.8');
    } finally {
      style.remove();
      document.body.style.cssText = '';
    }
  });
});

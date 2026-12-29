import { mount } from '@vue/test-utils';
import { expect, test, vi } from 'vitest';
import TokenExample from './TokenExample.vue';

vi.mock('vuepress/client', () => ({
  withBase: path => `/preview${path}`,
}));

test('previews blur on the same photo in both modes under the site base path', async () => {
  const wrapper = mount(TokenExample, {
    props: { category: 'blur', mode: 'light', value: '0rem' },
  });

  const preview = wrapper.get('.blurPreview');
  expect(preview.attributes('aria-hidden')).toBe('true');
  expect(preview.element.style.getPropertyValue('--blur-image')).toBe('url(/preview/assets/images/puffin.jpg)');
  expect(preview.element.style.getPropertyValue('--blur-radius')).toBe('0rem');

  await wrapper.setProps({ mode: 'dark', value: '12.8rem' });
  expect(preview.element.style.getPropertyValue('--blur-image')).toBe('url(/preview/assets/images/puffin.jpg)');
  expect(preview.element.style.getPropertyValue('--blur-radius')).toBe('12.8rem');
  wrapper.unmount();
});

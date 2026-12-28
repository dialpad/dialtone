import { mount } from '@vue/test-utils';
import { expect, test } from 'vitest';
import TokenExample from './TokenExample.vue';

test('previews blur at the token radius with contrasting stripes in either mode', async () => {
  const wrapper = mount(TokenExample, {
    props: { category: 'blur', mode: 'light', value: '0rem' },
  });

  const preview = wrapper.get('.blurPattern');
  expect(preview.attributes('aria-hidden')).toBe('true');
  expect(preview.classes()).toContain('d-bgg-pattern-slanted-stripes-dark');
  expect(preview.element.style.getPropertyValue('--blur-radius')).toBe('0rem');

  await wrapper.setProps({ mode: 'dark', value: '12.8rem' });
  expect(preview.classes()).toContain('d-bgg-pattern-slanted-stripes-light');
  expect(preview.element.style.getPropertyValue('--blur-radius')).toBe('12.8rem');
  wrapper.unmount();
});

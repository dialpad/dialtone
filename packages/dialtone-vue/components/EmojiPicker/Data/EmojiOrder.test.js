import { readFileSync } from 'node:fs';
import {
  OUTPUT_PATH,
  readInstalledToolkit,
  renderEmojiOrderModule,
  buildEmojiOrder,
} from '@/scripts/generate-emoji-order.mjs';

describe('EmojiOrder.js', () => {
  it('matches the installed emoji-toolkit: if not, run node packages/dialtone-vue/scripts/generate-emoji-order.mjs', () => {
    expect(readFileSync(OUTPUT_PATH, 'utf8')).toBe(renderEmojiOrderModule(readInstalledToolkit()));
  });

  it('lists only keys of the installed emoji-toolkit, each once', () => {
    const { emojiData } = readInstalledToolkit();
    const { order, keepsBase, hides } = buildEmojiOrder(emojiData);
    const listed = [...Object.values(order).flat(), ...keepsBase, ...hides];

    expect(listed.filter(key => !(key in emojiData))).toEqual([]);
    expect(new Set(Object.values(order).flat()).size).toBe(Object.values(order).flat().length);
  });
});

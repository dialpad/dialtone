<template>
  <span
    class="dtc-code-editor-input d-ws-pre-wrap"
    spellcheck="false"
    contenteditable
    @input="onInput"
  >
    <slot />
  </span>
</template>

<script setup>
import { nextTick } from 'vue';
import { textPosition } from '@/src/lib/text_position';

const emit = defineEmits(['input']);

function getCaretOffset (element) {
  const sel = window.getSelection();
  if (!sel.rangeCount) return 0;
  const range = sel.getRangeAt(0).cloneRange();
  range.selectNodeContents(element);
  range.setEnd(sel.getRangeAt(0).startContainer, sel.getRangeAt(0).startOffset);
  return range.toString().length;
}

function setCaretOffset (element, offset) {
  const position = textPosition(element, offset);
  if (!position) return;
  const sel = window.getSelection();
  const range = document.createRange();
  range.setStart(position.node, position.offset);
  range.collapse(true);
  sel.removeAllRanges();
  sel.addRange(range);
}

function onInput (e) {
  const offset = getCaretOffset(e.target);
  emit('input', e);
  nextTick(() => {
    setCaretOffset(e.target, offset);
  });
}
</script>

<script>
export default {
  name: 'DtcCodeEditorInput',
};
</script>

<style lang="less">
.dtc-code-editor-input {
  background-color: transparent;
  border-radius: var(--dt-size-radius-200);
  padding-inline: var(--dt-spacing-50);

  &:hover {
    outline: var(--dt-size-border-100) solid var(--dt-color-border-default);
  }
}
</style>

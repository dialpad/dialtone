<template>
  <!-- eslint-disable vue/no-static-inline-styles -->
  <dt-stack
    gap="500"
    class="d-wmx-800"
  >
    <dt-text>
      In a right-to-left row the first panel sits on the right and the handle follows the pointer.
      ArrowLeft and ArrowRight move the handle in the direction of the arrow. A column stays
      top to bottom.
    </dt-text>

    <dt-stack gap="200">
      <h4>Row, dir="rtl"</h4>
      <div
        dir="rtl"
        style="height: 200px; border: 1px solid var(--dt-color-border-default);"
      >
        <dt-resizable direction="row">
          <dt-resizable-panel id="rtl-first">
            <div class="d-d-flex d-ai-center d-jc-center d-w100p d-h100p d-bgc-purple-100">
              <span class="d-fs-200 d-fw-bold d-fc-purple-600">First panel</span>
            </div>
          </dt-resizable-panel>
          <dt-resizable-handle />
          <dt-resizable-panel id="rtl-second">
            <div class="d-d-flex d-ai-center d-jc-center d-w100p d-h100p d-bgc-gold-100">
              <span class="d-fs-200 d-fw-bold d-fc-gold-500">Second panel</span>
            </div>
          </dt-resizable-panel>
        </dt-resizable>
      </div>
    </dt-stack>

    <dt-stack gap="200">
      <h4>Column, dir="rtl"</h4>
      <div
        dir="rtl"
        style="height: 240px; border: 1px solid var(--dt-color-border-default);"
      >
        <dt-resizable direction="column">
          <dt-resizable-panel id="rtl-top">
            <div class="d-d-flex d-ai-center d-jc-center d-w100p d-h100p d-bgc-purple-100">
              <span class="d-fs-200 d-fw-bold d-fc-purple-600">Top panel</span>
            </div>
          </dt-resizable-panel>
          <dt-resizable-handle />
          <dt-resizable-panel id="rtl-bottom">
            <div class="d-d-flex d-ai-center d-jc-center d-w100p d-h100p d-bgc-gold-100">
              <span class="d-fs-200 d-fw-bold d-fc-gold-500">Bottom panel</span>
            </div>
          </dt-resizable-panel>
        </dt-resizable>
      </div>
    </dt-stack>
  </dt-stack>
</template>

<script setup>
import DtResizable from './Resizable.vue';
import DtResizablePanel from './ResizablePanel.vue';
import DtResizableHandle from './ResizableHandle.vue';
import { DtStack } from '@/components/Stack';
import { DtText } from '@/components/Text';
</script>

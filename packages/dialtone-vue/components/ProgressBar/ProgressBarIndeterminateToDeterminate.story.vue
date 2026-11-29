<template>
  <dt-stack
    gap="400"
    class="d-wmx-800"
  >
    <dt-text>
      Starts indeterminate, then switches in place when the first progress event arrives
      after {{ waitMs / 1000 }}s. Watch the 200ms shrink from the 40% segment to the value.
    </dt-text>
    <dt-stack gap="200">
      <dt-text
        id="itd-label"
        kind="label"
      >
        Uploading recording.mp3
      </dt-text>
      <dt-progress-bar
        v-if="!done"
        :indeterminate="uploaded === null"
        :progress="uploaded ?? 0"
        aria-labelledby="itd-label"
      />
      <dt-text
        v-else
        tone="positive"
      >
        Upload complete
      </dt-text>
      <div
        role="status"
        class="d-vi-visible-sr"
      >
        {{ done ? 'Upload complete' : '' }}
      </div>
    </dt-stack>
    <dt-stack
      direction="row"
      gap="300"
      align="center"
    >
      <dt-button
        size="100"
        kind="muted"
        importance="outlined"
        @click="start(2000)"
      >
        Restart (first event at 2s)
      </dt-button>
      <dt-button
        size="100"
        kind="muted"
        importance="outlined"
        @click="start(8000)"
      >
        Restart (first event at 8s)
      </dt-button>
      <dt-text
        kind="code"
        size="100"
      >
        {{ uploaded === null ? 'indeterminate' : `${uploaded}%` }}
      </dt-text>
    </dt-stack>
  </dt-stack>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { DtProgressBar } from './';
import { DtStack } from '@/components/Stack';
import { DtText } from '@/components/Text';
import { DtButton } from '@/components/Button';

const uploaded = ref(null);
const waitMs = ref(2000);
const done = computed(() => uploaded.value === 100);
let timer;

function tick () {
  uploaded.value = Math.min(100, (uploaded.value ?? 0) + 10);
  if (uploaded.value < 100) timer = setTimeout(tick, 400);
}

function start (ms) {
  clearTimeout(timer);
  waitMs.value = ms;
  uploaded.value = null;
  timer = setTimeout(tick, ms);
}

onMounted(() => start(2000));
onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
  <div v-dt-scrollbar:always>
    <div class="d-hmx-800 d-bar-400 d-ba d-bc-subtle">
      <table v-dt-mode:[mode] class="d-bgc-primary d-table dialtone-doc-table">
        <thead class="d-bgc-primary d-ps-sticky d-zi-base1 d-ibs-0">
          <tr>
            <th
              scope="col"
              class="d-p-0 d-bbw0 d-tt-none"
            >
              <div class="d-p-200 d-bb d-bbw1">
                Preview
              </div>
            </th>
            <th
              scope="col"
              class="d-p-0 d-bbw0 d-tt-none"
            >
              <div class="d-p-200 d-bb d-bbw1">
                Token Name
              </div>
            </th>
            <th
              v-if="showValue"
              scope="col"
              class="d-p-0 d-bbw0 d-tt-none d-ta-right"
            >
              <div class="d-p-200 d-bb d-bbw1">
                {{ tokenList ? "REM" : "Value" }}
              </div>
            </th>
            <th
              v-show="!!tokenList"
              scope="col"
              class="d-p-0 d-bbw0"
            >
              <div class="d-p-200 d-bb d-bbw1">
                PX
              </div>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="({
              exampleValue, exampleName, name, tokenValue, description, deprecated, useInstead,
            }) in shownTokens"
            :key="name"
            tabindex="0"
            @mouseenter="onEnterRow(name)"
            @mouseleave="onLeaveRow()"
            @focusin="onEnterRow(name)"
            @focusout="onLeaveRow()"
          >
            <td class="d-w-100 sm:d-w-200 d-box-content">
              <token-example
                :category="category"
                :name="exampleName || name"
                :value="exampleValue.toString()"
                :mode="mode"
              />
            </td>
            <th scope="row">
              <dt-badge v-if="deprecated" type="critical" kind="label" text="Deprecated" />
              <dt-stack
                direction="row"
                gap="50"
                align="center"
                class="token-name"
              >
                <dt-text as="p" kind="label" :size="200">
                  {{ name }}
                </dt-text>
                <div class="d-w-50">
                  <dt-lazy-show :show="showCopyButton(name)">
                    <copy-button
                      v-if="!isSmallDevice"
                      :text="name"
                      aria-label="Copy Token"
                    />
                  </dt-lazy-show>
                </div>
              </dt-stack>
              <!-- eslint-disable-next-line vue/no-v-text-v-html-on-component -->
              <dt-text kind="body" :size="200" tone="tertiary" v-html="description" />
              <dt-text
                v-for="line in useInstead"
                :key="line"
                as="p"
                kind="body"
                :size="200"
                tone="secondary"
              >
                {{ line }}
              </dt-text>
              <token-value
                v-if="isSmallDevice && showValue"
                :token-value="valueToString(tokenValue)"
                :tokens="tokens"
              />
            </th>
            <td v-if="!isSmallDevice && showValue" class="d-ta-right d-wmx-250">
              <dt-text as="span" kind="code" :size="300" class="d-fc-blue-800">
                <token-value :token-value="valueToString(tokenValue)" :tokens="tokens" />
              </dt-text>
            </td>
            <td v-if="!!tokenList">
              <dt-text as="div" kind="code" :size="300" class="d-docsite-code d-wmx-400">
                {{ remToPixels(tokenValue) }}
              </dt-text>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script>
import CopyButton from '../CopyButton.vue';
import TokenExample from './TokenExample.vue';
import TokenValue from './TokenValue.vue';
import { CATEGORY_MAP } from './constants';

export default {
  name: 'TokenTable',

  components: {
    CopyButton,
    TokenExample,
    TokenValue,
  },

  props: {
    tokens: {
      type: Array,
      default: () => [],
    },

    category: {
      type: String,
      default: 'color',
      validator: (v) => Object.keys(CATEGORY_MAP).includes(v),
    },

    tokenList: {
      type: Boolean,
      default: false,
    },

    mode: {
      type: String,
      required: true,
    },

    showValue: {
      type: Boolean,
      default: true,
    },
  },

  data: () => ({
    hoveredRow: null,
    isSmallDevice: false,
  }),

  computed: {
    shownTokens () {
      return this.tokens.filter(token => !token.hidden);
    },
  },

  beforeMount () {
    this.isSmallDevice = window.outerWidth <= 480;
  },

  methods: {
    valueToString (value) {
      if (Array.isArray(value)) {
        return value.map(partial => partial.toString());
      }
      return value.toString();
    },

    remToPixels (value) {
      if (this.category !== 'size' && this.category !== 'space') return;
      return `${parseFloat(value.replace('rem', '')) * 10}px`;
    },

    onEnterRow (name) {
      this.hoveredRow = name;
    },

    onLeaveRow () {
      this.hoveredRow = null;
    },

    showCopyButton (name) {
      return this.hoveredRow === name;
    },
  },
};
</script>

<style scoped>
.token-name {
  /* make space for the copy button that appears on mouse enter */
  min-block-size: 2.8rem;
}

.d-table th {
  color: var(--color-foreground-tertiary);
  font-weight: var(--dt-font-weight-semi-bold);
}

.d-table tr th:first-child {
  inline-size: 16rem;
}

.d-table thead tr {
  display: none;
}

@media (min-width: 480px) {
  .d-table thead tr {
    display: table-row;
  }
}
</style>

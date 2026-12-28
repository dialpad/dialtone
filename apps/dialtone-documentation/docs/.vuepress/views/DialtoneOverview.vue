<template>
  <overview :pages="pages" :show-thumbnails="false" />
</template>

<script setup>
import { computed } from 'vue';
import { useThemeLocaleData } from '@vuepress/plugin-theme-data/client';
import Overview from './Overview.vue';
import { getDialtoneOverviewCards } from '../theme/utils/overviewCards.js';

const themeData = useThemeLocaleData();
const pages = computed(() => getDialtoneOverviewCards(themeData.value.sidebar));
</script>

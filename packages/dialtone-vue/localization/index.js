import { ref } from 'vue';
import { LocaleManager, RawBundleSource, MemoryStorageWrapper } from '@dialpad/i18n';

import enUS from './en-US.ftl?raw';
import zhCN from './zh-CN.ftl?raw';
import nlNL from './nl-NL.ftl?raw';
import frFR from './fr-FR.ftl?raw';
import deDE from './de-DE.ftl?raw';
import itIT from './it-IT.ftl?raw';
import jaJP from './ja-JP.ftl?raw';
import koKR from './ko-KR.ftl?raw';
import ptBR from './pt-BR.ftl?raw';
import ruRU from './ru-RU.ftl?raw';
import esLA from './es-LA.ftl?raw';
import svSE from './sv-SE.ftl?raw';

const dialtoneNamespace = 'dialtone';
const allowedLocales = {
  ENGLISH: 'en-US',
  CHINESE: 'zh-CN',
  DUTCH: 'nl-NL',
  FRENCH: 'fr-FR',
  GERMAN: 'de-DE',
  ITALIAN: 'it-IT',
  JAPANESE: 'ja-JP',
  KOREAN: 'ko-KR',
  PORTUGUESE: 'pt-BR',
  RUSSIAN: 'ru-RU',
  SPANISH: 'es-LA',
  SWEDISH: 'sv-SE',
};
const fallbackLocale = 'en-US';
/**
 * Default key name used by the LocaleManager to store the user's preferred locale in localStorage
 */
const localeManagerStorageKey = 'user-locale';

/**
 * Reactive copy of the current locale, so computeds and templates that read `currentLocale` rerun after a switch.
 * It lives at module scope rather than on the instance: an instance kept in a component's `data()` is made reactive,
 * and Vue would unwrap a ref stored on it, so `ref.value` would read `undefined`.
 */
const currentLocaleRef = ref(fallbackLocale);

/**
 * Dialtone localization class, follows the singleton pattern to make sure only one instance of the class is created.
 * Initializes the localeManager and looks for changes on the browser storage to update the current locale.
 * https://github.com/dialpad/goblin-client-tools/tree/main/packages/i18n#i18n-vue-3-compatible
 */
export class DialtoneLocalization {
  /**
   * @param {string | null} [locale] The preferred locale, or the browser preference when omitted.
   */
  constructor (locale = null) {
    if (typeof DialtoneLocalization.instance === 'object') {
      return DialtoneLocalization.instance;
    }

    this._locale = locale || DialtoneLocalization.getPreferredLocale();

    const bundleSource = new RawBundleSource({
      resources: RawBundleSource.builtResources([
        ['en-US', dialtoneNamespace, enUS],
        ['zh-CN', dialtoneNamespace, zhCN],
        ['nl-NL', dialtoneNamespace, nlNL],
        ['fr-FR', dialtoneNamespace, frFR],
        ['de-DE', dialtoneNamespace, deDE],
        ['it-IT', dialtoneNamespace, itIT],
        ['ja-JP', dialtoneNamespace, jaJP],
        ['ko-KR', dialtoneNamespace, koKR],
        ['pt-BR', dialtoneNamespace, ptBR],
        ['ru-RU', dialtoneNamespace, ruRU],
        ['es-LA', dialtoneNamespace, esLA],
        ['sv-SE', dialtoneNamespace, svSE],
      ]),
    });

    const localeOptions = {
      bundleSource,
      allowedLocales: Object.values(allowedLocales),
      fallbackLocale,
      preferredLocale: this._locale,
      namespaces: [dialtoneNamespace],
    };
    let localeManager;
    try {
      localeManager = new LocaleManager(localeOptions);
    } catch (error) {
      if (error.name !== 'SecurityError') throw error;
      localeManager = new LocaleManager({ ...localeOptions, storageWrapper: new MemoryStorageWrapper() });
    }

    /** @private */
    this._localeManager = localeManager;
    DialtoneLocalization.instance = this;
    /** @private */
    this.i18n = localeManager.useI18N(dialtoneNamespace);

    currentLocaleRef.value = this._locale;

    if (typeof window !== 'undefined') {
      /**
       * @description
       * When the browser storage changes, update the current locale
       * @param event
       */
      window.addEventListener('storage', (event) => {
        if (event.key === localeManagerStorageKey) {
          this.currentLocale = event.newValue;
        }
      });
    }

    return this;
  }

  /**
   * Gets the preferred locale from user's locale stored in localStorage or the browser language
   * @returns { string }
   */
  static getPreferredLocale () {
    /**
     * Early return if we're not in the browser or if localStorage is not available
     */
    if (typeof window === 'undefined') {
      return fallbackLocale;
    }

    let storedLanguage;
    try {
      const storage = window.localStorage;
      if (!storage) return fallbackLocale;
      storedLanguage = storage.getItem(localeManagerStorageKey);
    } catch {
      return fallbackLocale;
    }

    // Only trust the stored locale if it's one Dialtone actually ships a bundle for.
    // Callers (e.g. UC/UV) may allow locales Dialtone doesn't support, which would
    // otherwise crash the LocaleManager during render.
    const localStorageLanguage = Object.values(allowedLocales).includes(storedLanguage)
      ? storedLanguage
      : null;

    // Get the first two letters of the navigator language and check if it's in the allowed locales
    const navigatorLanguage = Object.values(allowedLocales)
      .find(locale => locale.startsWith(navigator.language.slice(0, 2)));

    return localStorageLanguage || navigatorLanguage || fallbackLocale;
  }

  static getAllowedLocales () {
    return allowedLocales;
  }

  /**
   * Passthrough function to the i18n $t function including the dialtone namespace
   * Returns a translated string based on a key and optional variables.
   * It’s used for simple text translations.
   * https://github.com/dialpad/goblin-client-tools/tree/main/packages/i18n#t
   */
  $t (...args) {
    return this.i18n.$t(...args);
  }

  /**
   * Passthrough function to the i18n $ta function including the dialtone namespace
   * Returns an object containing translated attributes to pass directly as props to components, it can contain
   * aria-label, title, etc, rather than just a plain text. It’s useful for handling element attributes in the UI.
   * https://github.com/dialpad/goblin-client-tools/tree/main/packages/i18n#ta
   */
  $ta (...args) {
    return this.i18n.$ta(...args);
  }

  get currentLocale () {
    return currentLocaleRef.value;
  }

  set currentLocale (newLocale) {
    if (newLocale === this._locale) return;
    if (!Object.values(allowedLocales).includes(newLocale)) {
      throw new Error(`Locale ${newLocale} is not allowed, please use one of the following: ${Object.values(allowedLocales).join(', ')}`);
    }

    // Call the manager Dialtone owns directly: `i18n.setI18N` only finds managers provided to a Vue app or
    // registered globally, and Dialtone's is neither, so it throws. Only `preferredLocale` is passed, so the
    // manager keeps the allowed locales and namespaces Dialtone gave it.
    // `_locale` and the reactive copy are assigned afterwards so they keep their old value if the switch throws.
    this._localeManager.updateLocaleSettings({ preferredLocale: newLocale });
    this._locale = newLocale;
    currentLocaleRef.value = newLocale;
  }
}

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
 * The storage Dialtone gives its locale manager. Reads and writes go through to the given storage, but writes are
 * skipped while `skipSaving` is set, so a locale another tab already saved can be applied without saving it again.
 * `@dialpad/i18n` saves on every switch and has no option to skip it, but it takes the storage as an option.
 * @private
 */
class LocaleStorage {
  constructor (storage) {
    this.storage = storage;
    this.skipSaving = false;
  }

  getItem (key) {
    return this.storage.getItem(key);
  }

  setItem (key, value) {
    if (!this.skipSaving) this.storage.setItem(key, value);
  }

  removeItem (key) {
    this.storage.removeItem(key);
  }

  clear () {
    this.storage.clear();
  }
}

/**
 * The latest locale another tab saved: read from storage when the event arrives, as a newer event may follow with a
 * newer value. Returns undefined when storage can't be read, as the event's value can't be confirmed as saved.
 * @param {StorageEvent} event
 * @returns {string|null|undefined}
 */
function latestStoredLocale (event) {
  try {
    return event.storageArea.getItem(event.key);
  } catch {
    return undefined;
  }
}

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
    let localeStorage;
    try {
      // Reading `localStorage` throws a SecurityError when the browser blocks storage.
      localeStorage = new LocaleStorage(globalThis.localStorage ?? new MemoryStorageWrapper());
      localeManager = new LocaleManager({ ...localeOptions, storageWrapper: localeStorage });
    } catch (error) {
      if (error.name !== 'SecurityError') throw error;
      localeStorage = new LocaleStorage(new MemoryStorageWrapper());
      localeManager = new LocaleManager({ ...localeOptions, storageWrapper: localeStorage });
    }

    /** @private */
    this._localeManager = localeManager;
    DialtoneLocalization.instance = this;
    /** @private */
    this.i18n = localeManager.useI18N(dialtoneNamespace);

    /** @private */
    this._localeStorage = localeStorage;
    currentLocaleRef.value = this._locale;

    if (typeof window !== 'undefined') {
      /**
       * @description
       * When another tab saves a locale, switch to the latest saved one without saving it again: saving it back
       * could overwrite a newer choice, and two tabs switching at once would keep overwriting each other.
       * Acts only on events from the storage area the locale is saved to.
       * @param event
       */
      window.addEventListener('storage', (event) => {
        if (event.storageArea !== this._localeStorage.storage) return;
        if (event.key === localeManagerStorageKey) {
          const latestLocale = latestStoredLocale(event);
          if (latestLocale === undefined) return;
          this._switchLocale(latestLocale, { save: false });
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
    this._switchLocale(newLocale, { save: true });
  }

  /**
   * Switches the locale. A switch made in this tab is saved, so other tabs follow it; one that comes from another
   * tab isn't, since that tab already saved it.
   * @param {string} newLocale
   * @param {{ save: boolean }} options
   * @private
   */
  _switchLocale (newLocale, { save }) {
    if (newLocale === this._locale) return;
    if (!Object.values(allowedLocales).includes(newLocale)) {
      throw new Error(`Locale ${newLocale} is not allowed, please use one of the following: ${Object.values(allowedLocales).join(', ')}`);
    }

    // Call the manager Dialtone owns directly: `i18n.setI18N` only finds managers provided to a Vue app or
    // registered globally, and Dialtone's is neither, so it throws. Only `preferredLocale` is passed, so the
    // manager keeps the allowed locales and namespaces Dialtone gave it.
    // `_locale` and the reactive copy are assigned afterwards so they keep their old value if the switch throws.
    this._localeStorage.skipSaving = !save;
    try {
      this._localeManager.updateLocaleSettings({ preferredLocale: newLocale });
    } finally {
      this._localeStorage.skipSaving = false;
    }
    this._locale = newLocale;
    currentLocaleRef.value = newLocale;
  }
}

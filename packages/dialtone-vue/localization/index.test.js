import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { DialtoneLocalization } from './index';
import DtPagination from '../components/Pagination/Pagination.vue';

describe('DialtoneLocalization Tests', () => {
  const localeManagerStorageKey = 'user-locale';

  afterEach(() => {
    window.localStorage.removeItem(localeManagerStorageKey);
    vi.unstubAllGlobals();
  });

  describe('getPreferredLocale', () => {
    it.each(['access', 'read'])('falls back to English when storage %s throws', failure => {
      const storage = failure === 'access'
        ? vi.spyOn(window, 'localStorage', 'get')
        : vi.spyOn(Storage.prototype, 'getItem');
      storage.mockImplementation(() => {
        throw new DOMException('Storage is blocked', 'SecurityError');
      });

      try {
        expect(DialtoneLocalization.getPreferredLocale()).toBe('en-US');
      } finally {
        storage.mockRestore();
      }
    });

    it('returns the stored locale when it is supported', () => {
      window.localStorage.setItem(localeManagerStorageKey, 'fr-FR');

      expect(DialtoneLocalization.getPreferredLocale()).toBe('fr-FR');
    });

    it('falls back to English when the stored locale is not supported by Dialtone', () => {
      window.localStorage.setItem(localeManagerStorageKey, 'tr-TR');
      vi.stubGlobal('navigator', { language: 'tr-TR' });

      expect(DialtoneLocalization.getPreferredLocale()).toBe('en-US');
    });

    it('falls back to the navigator language when no stored locale is supported', () => {
      window.localStorage.setItem(localeManagerStorageKey, 'tr-TR');
      vi.stubGlobal('navigator', { language: 'de-DE' });

      expect(DialtoneLocalization.getPreferredLocale()).toBe('de-DE');
    });
  });

  it('initializes with blocked storage without replacing the host handler', () => {
    const previousHandler = window.onstorage;
    const hostHandler = () => {};
    window.onstorage = hostHandler;
    const storage = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('Storage is blocked', 'SecurityError');
    });

    try {
      new DialtoneLocalization();
      expect(window.onstorage).toBe(hostHandler);
    } finally {
      storage.mockRestore();
      window.onstorage = previousHandler;
    }
  });

  describe('currentLocale', () => {
    let localization;

    let storageListeners;

    beforeEach(() => {
      delete DialtoneLocalization.instance;
      // Every instance registers a window listener that is never removed, so track them to avoid
      // listeners from earlier instances reacting to storage events in later tests.
      storageListeners = [];
      const addEventListener = window.addEventListener.bind(window);
      vi.spyOn(window, 'addEventListener').mockImplementation((type, listener, options) => {
        if (type === 'storage') storageListeners.push(listener);
        addEventListener(type, listener, options);
      });
      localization = new DialtoneLocalization('en-US');
    });

    afterEach(() => {
      storageListeners.forEach(listener => window.removeEventListener('storage', listener));
      vi.restoreAllMocks();
      delete DialtoneLocalization.instance;
    });

    it('translates with the new locale after switching', () => {
      expect(localization.$t('DIALTONE_CLOSE_BUTTON')).toBe('Click to close');

      localization.currentLocale = 'fr-FR';

      expect(localization.currentLocale).toBe('fr-FR');
      expect(localization.$t('DIALTONE_CLOSE_BUTTON')).toBe('Cliquez pour fermer');
    });

    it('can switch back to the previous locale', () => {
      localization.currentLocale = 'fr-FR';
      localization.currentLocale = 'en-US';

      expect(localization.$t('DIALTONE_CLOSE_BUTTON')).toBe('Click to close');
    });

    it('does nothing when setting the current locale again', () => {
      window.localStorage.setItem(localeManagerStorageKey, 'stored-value');

      localization.currentLocale = 'en-US';

      expect(localization.currentLocale).toBe('en-US');
      expect(window.localStorage.getItem(localeManagerStorageKey)).toBe('stored-value');
    });

    it('throws for a locale that is not allowed and keeps the current one', () => {
      expect(() => { localization.currentLocale = 'tr-TR'; }).toThrow('Locale tr-TR is not allowed');
      expect(localization.currentLocale).toBe('en-US');
    });

    it('keeps the old locale and rethrows when the switch fails', () => {
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('Storage is full', 'QuotaExceededError');
      });

      expect(() => { localization.currentLocale = 'fr-FR'; }).toThrow('Storage is full');
      expect(localization.currentLocale).toBe('en-US');
      expect(localization.$t('DIALTONE_CLOSE_BUTTON')).toBe('Click to close');
    });

    it('switches the locale when another tab changes it in storage', () => {
      window.localStorage.setItem(localeManagerStorageKey, 'fr-FR');
      window.dispatchEvent(new StorageEvent('storage', {
        key: localeManagerStorageKey,
        newValue: 'fr-FR',
        storageArea: window.localStorage,
      }));

      expect(localization.currentLocale).toBe('fr-FR');
      expect(localization.$t('DIALTONE_CLOSE_BUTTON')).toBe('Cliquez pour fermer');
    });

    describe('when another tab changes the locale', () => {
      const dispatchStorageEvent = newValue => window.dispatchEvent(new StorageEvent('storage', {
        key: localeManagerStorageKey,
        newValue,
        storageArea: window.localStorage,
      }));

      it('ends on the newest stored locale after two events in quick succession', () => {
        // Both tabs have already saved by the time this tab handles the first event.
        window.localStorage.setItem(localeManagerStorageKey, 'de-DE');

        dispatchStorageEvent('fr-FR');

        expect(localization.currentLocale).toBe('de-DE');
        expect(window.localStorage.getItem(localeManagerStorageKey)).toBe('de-DE');

        dispatchStorageEvent('de-DE');

        expect(localization.currentLocale).toBe('de-DE');
        expect(window.localStorage.getItem(localeManagerStorageKey)).toBe('de-DE');
        expect(localization.$t('DIALTONE_CLOSE_BUTTON')).toBe('Zum Schließen klicken');
      });

      it('does not save the locale back to storage', () => {
        window.localStorage.setItem(localeManagerStorageKey, 'fr-FR');
        const setItem = vi.spyOn(Storage.prototype, 'setItem');

        dispatchStorageEvent('fr-FR');

        expect(localization.currentLocale).toBe('fr-FR');
        expect(localization.$t('DIALTONE_CLOSE_BUTTON')).toBe('Cliquez pour fermer');
        expect(setItem).not.toHaveBeenCalled();
      });

      it('ignores events from other storage areas', () => {
        try {
          window.sessionStorage.setItem(localeManagerStorageKey, 'fr-FR');
          window.dispatchEvent(new StorageEvent('storage', {
            key: localeManagerStorageKey,
            newValue: 'fr-FR',
            storageArea: window.sessionStorage,
          }));

          expect(localization.currentLocale).toBe('en-US');

          localization.currentLocale = 'fr-FR';

          expect(window.localStorage.getItem(localeManagerStorageKey)).toBe('fr-FR');
        } finally {
          window.sessionStorage.removeItem(localeManagerStorageKey);
        }
      });

      it('ignores events when the stored locale cannot be read', () => {
        const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
          throw new DOMException('Storage is unavailable', 'SecurityError');
        });

        try {
          dispatchStorageEvent('fr-FR');

          expect(localization.currentLocale).toBe('en-US');
        } finally {
          getItem.mockRestore();
        }

        localization.currentLocale = 'fr-FR';

        expect(window.localStorage.getItem(localeManagerStorageKey)).toBe('fr-FR');
      });

      it('ignores events without a storage area', () => {
        window.dispatchEvent(new StorageEvent('storage', { key: localeManagerStorageKey, newValue: 'fr-FR' }));

        expect(localization.currentLocale).toBe('en-US');

        localization.currentLocale = 'fr-FR';

        expect(window.localStorage.getItem(localeManagerStorageKey)).toBe('fr-FR');
      });
    });

    it('saves a switch made in this tab to storage', () => {
      localization.currentLocale = 'fr-FR';

      expect(window.localStorage.getItem(localeManagerStorageKey)).toBe('fr-FR');
    });
  });

  describe('mounted components', () => {
    let wrapper;

    afterEach(() => {
      wrapper?.unmount();
      new DialtoneLocalization().currentLocale = 'en-US';
      window.localStorage.removeItem(localeManagerStorageKey);
    });

    it('re-renders with the new locale after a switch, without remounting', async () => {
      wrapper = mount(DtPagination, {
        props: { totalPages: 5, activePage: 1, ariaLabel: 'Pagination' },
      });
      const nextButton = () => wrapper.find('[data-qa="dt-pagination-next"]');

      expect(nextButton().attributes('aria-label')).toBe('Next page');

      new DialtoneLocalization().currentLocale = 'fr-FR';
      await nextTick();

      expect(nextButton().attributes('aria-label')).toBe('Page suivante');
    });

    it('reads and switches the locale through an instance kept in a component\'s data()', async () => {
      wrapper = mount({
        data: () => ({ localization: new DialtoneLocalization() }),
        template: '<span data-qa="locale">{{ localization.currentLocale }}</span>',
      });
      const locale = () => wrapper.find('[data-qa="locale"]').text();

      expect(locale()).toBe('en-US');

      wrapper.vm.localization.currentLocale = 'fr-FR';
      await nextTick();

      expect(wrapper.vm.localization.currentLocale).toBe('fr-FR');
      expect(new DialtoneLocalization().currentLocale).toBe('fr-FR');
      expect(locale()).toBe('fr-FR');
    });
  });
});

import { computed, effectScope } from 'vue';
import { mount } from '@vue/test-utils';
import v8 from 'node:v8';
import vm from 'node:vm';
import { DtTooltip } from '@/components/Tooltip';
import { DtTooltipDirective } from '@/directives/tooltip_directive';
import { flushPromises } from '@/common/utils';
import { popoverLevelAt, registerPopoverContent, unregisterPopoverContent } from './popover_layer_key';

v8.setFlagsFromString('--expose-gc');
const gc = vm.runInNewContext('gc');

// How many of 20 sections that held a tooltip are still in memory after they were unmounted and removed.
const retained = async (template) => {
  const sections = [];
  for (let i = 0; i < 20; i++) {
    const host = document.body.appendChild(document.createElement('div'));
    const wrapper = mount({ components: { DtTooltip }, template }, {
      global: { plugins: [DtTooltipDirective] },
      attachTo: host,
    });
    await flushPromises();
    sections.push(new WeakRef(host.querySelector('section')));
    wrapper.unmount();
    host.remove();
  }
  for (let i = 0; i < 5; i++) {
    await new Promise(resolve => setTimeout(resolve, 20));
    gc();
  }
  return sections.filter(section => section.deref()).length;
};

describe('popover layer lookup', () => {
  it.each([
    ['DtTooltip', '<section><dt-tooltip message="m"><template #anchor><button>b</button></template></dt-tooltip></section>'],
    ['v-dt-tooltip', '<section><button v-dt-tooltip="\'m\'">b</button></section>'],
  ])('lets the page section around a %s be collected', async (_name, template) => {
    // jsdom itself can hold the last one.
    expect(await retained(template)).toBeLessThanOrEqual(1);
  });

  it('is seen by a lookup made before the popover registered, and after it unregisters', () => {
    const content = document.createElement('div');
    const anchor = content.appendChild(document.createElement('button'));
    const scope = effectScope();
    const level = scope.run(() => computed(() => popoverLevelAt(anchor)));
    expect(level.value).toBeNull();
    registerPopoverContent(content, () => '500');
    expect(level.value).toBe('500');
    unregisterPopoverContent(content);
    expect(level.value).toBeNull();
    scope.stop();
  });

  it('finds a popover registered by another copy of the package', async () => {
    vi.resetModules();
    const otherCopy = await import('./popover_layer_key');
    expect(otherCopy.popoverLevelAt).not.toBe(popoverLevelAt);
    const content = document.createElement('div');
    const anchor = content.appendChild(document.createElement('button'));
    otherCopy.registerPopoverContent(content, () => '500');
    expect(popoverLevelAt(anchor)).toBe('500');
  });

  it('registers in a copy on another Vue without touching this copy\'s refs', async () => {
    // Another Vue minor throws when asked to trigger a ref it did not make.
    vi.resetModules();
    vi.doMock('vue', async () => {
      const vue = await vi.importActual('vue');
      const own = new WeakSet();
      return {
        ...vue,
        shallowRef: (value) => {
          const made = vue.shallowRef(value);
          own.add(made);
          return made;
        },
        triggerRef: (ref) => {
          if (!own.has(ref)) throw new TypeError('ref from another Vue');
          vue.triggerRef(ref);
        },
      };
    });
    const otherCopy = await import('./popover_layer_key');
    vi.doUnmock('vue');
    const content = document.createElement('div');
    expect(() => {
      otherCopy.registerPopoverContent(content, () => '500');
      otherCopy.unregisterPopoverContent(content);
    }).not.toThrow();
  });

  it('looks past an unraised popover to the raised one around it', () => {
    const outer = document.createElement('div');
    const inner = outer.appendChild(document.createElement('div'));
    const anchor = inner.appendChild(document.createElement('button'));
    registerPopoverContent(outer, () => '500');
    registerPopoverContent(inner, () => null);
    expect(popoverLevelAt(anchor)).toBe('500');
  });

  // A form or image named "host" becomes `document.host` in browsers. jsdom doesn't name elements on `document`,
  // so define it. The getter gives up after a few reads, so an endless walk fails instead of hanging the runner.
  it('stops at the document when the page has an element named "host"', () => {
    const anchor = document.body.appendChild(document.createElement('button'));
    let reads = 0;
    Object.defineProperty(document, 'host', {
      configurable: true,
      get: () => {
        if (++reads > 3) throw new Error('the walk restarted from document.host');
        return document.body;
      },
    });
    try {
      expect(popoverLevelAt(anchor)).toBeNull();
    } finally {
      delete document.host;
      anchor.remove();
    }
  });

  it('finds the popover around an anchor in a shadow root', () => {
    const content = document.createElement('div');
    const root = content.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
    const anchor = root.appendChild(document.createElement('button'));
    registerPopoverContent(content, () => '500');
    expect(popoverLevelAt(anchor)).toBe('500');
  });
});

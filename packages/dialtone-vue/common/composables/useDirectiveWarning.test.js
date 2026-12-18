import { mount } from '@vue/test-utils';
import { defineComponent, h, render } from 'vue';
import { useDirectiveWarning } from './useDirectiveWarning';
import { DtFocustrapDirective } from '@/directives/focustrap_directive';
import { DtBanner } from '@/components/Banner';
import { DtBox } from '@/components/Box';
import { DtFilterPill } from '@/components/FilterPill';
import { DtImageViewer } from '@/components/ImageViewer';
import { DtModal } from '@/components/Modal';
import { DtPopover } from '@/components/Popover';
import { DtSplitButton } from '@/components/SplitButton';

const IMAGE_VIEWER_PROPS = { imageSrc: 'photo.png', imageAlt: 'A photo', ariaLabel: 'Open the photo' };

const MISSING_FOCUSTRAP_NOTE = '[Dialtone] DtTestHost: this app hasn\'t registered v-dt-focustrap, so Tab moves ' +
  'focus out of DtTestHost. Register it once with app.use(DtFocustrapDirective).';

const TestHost = defineComponent({
  name: 'DtTestHost',
  props: { trapFocus: { type: Boolean, default: true } },
  setup (props) {
    useDirectiveWarning('DtTestHost', 'dt-focustrap', () => props.trapFocus);
    return () => h('div', { 'data-qa': 'test-host' });
  },
});

// Two hosts in one app, to see whether the second one notes it too.
const TwoHosts = defineComponent({
  name: 'TwoHosts',
  setup () {
    return () => [h(TestHost), h(TestHost)];
  },
});

let mockProps = {};
let mockPlugins = [];

describe('useDirectiveWarning Tests', () => {
  let wrapper;
  let info;

  const updateWrapper = (component = TestHost) => {
    wrapper = mount(component, {
      props: { ...mockProps },
      global: { plugins: [...mockPlugins] },
    });
  };

  beforeEach(() => {
    info = vi.spyOn(console, 'info').mockImplementation(() => {});
  });

  afterEach(() => {
    mockProps = {};
    mockPlugins = [];
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  describe('Validation Tests', () => {
    describe('When the app has not registered the directive', () => {
      it('names the component, the directive, what is lost and the line that registers it', () => {
        updateWrapper();

        expect(info).toHaveBeenCalledTimes(1);
        expect(info).toHaveBeenCalledWith(MISSING_FOCUSTRAP_NOTE);
      });
    });

    describe('When the app has registered the directive', () => {
      it('does not note it', () => {
        mockPlugins = [DtFocustrapDirective];
        updateWrapper();

        expect(info).not.toHaveBeenCalled();
      });
    });

    describe('When the app has registered the directive under a name Vue also resolves', () => {
      it.each(['dtFocustrap', 'DtFocustrap'])('does not note it for %s', (name) => {
        mockPlugins = [{ install: (app) => app.directive(name, {}) }];
        updateWrapper();

        expect(info).not.toHaveBeenCalled();
      });
    });

    describe('When the component is rendered without an app', () => {
      it('notes it instead of failing to render', () => {
        const container = document.createElement('div');

        render(h(TestHost), container);

        expect(container.querySelector('[data-qa="test-host"]')).not.toBeNull();
        expect(info).toHaveBeenCalledWith(MISSING_FOCUSTRAP_NOTE);
        render(null, container);
      });
    });

    describe('When the component does not use the directive yet', () => {
      it('notes it once the component starts using it', async () => {
        mockProps = { trapFocus: false };
        updateWrapper();
        expect(info).not.toHaveBeenCalled();

        await wrapper.setProps({ trapFocus: true });

        expect(info).toHaveBeenCalledWith(MISSING_FOCUSTRAP_NOTE);
      });
    });

    describe('When several components in one app need the directive', () => {
      it('notes it once', () => {
        updateWrapper(TwoHosts);

        expect(info).toHaveBeenCalledTimes(1);
      });
    });

    describe('When NODE_ENV is production', () => {
      it('does not note it', () => {
        vi.stubEnv('NODE_ENV', 'production');
        updateWrapper();

        expect(info).not.toHaveBeenCalled();
      });
    });

    // An ES module page with no bundler has no process global, and nothing replaces process.env.NODE_ENV.
    describe('When there is no process global', () => {
      it('renders without noting it', () => {
        vi.stubGlobal('process', undefined);

        expect(() => updateWrapper()).not.toThrow();
        expect(wrapper.find('[data-qa="test-host"]').exists()).toBe(true);
        expect(info).not.toHaveBeenCalled();
      });
    });
  });
});

// Each component that resolves a directive by name, with props that make it use the directive and, where it
// uses it only sometimes, props that don't.
const FOCUSTRAP = { directive: 'dt-focustrap', plugin: 'DtFocustrapDirective' };
const SCROLLBAR = { directive: 'dt-scrollbar', plugin: 'DtScrollbarDirective' };
const TOOLTIP = { directive: 'dt-tooltip', plugin: 'DtTooltipDirective' };
const COMPONENTS = [
  { name: 'DtModal', component: DtModal, ...FOCUSTRAP, using: {} },
  { name: 'DtImageViewer', component: DtImageViewer, ...FOCUSTRAP, using: IMAGE_VIEWER_PROPS },
  { name: 'DtPopover', component: DtPopover, ...FOCUSTRAP, using: {}, notUsing: { modal: false } },
  { name: 'DtPopover', component: DtPopover, ...FOCUSTRAP, using: { modal: false, focustrap: true } },
  { name: 'DtBanner', component: DtBanner, ...FOCUSTRAP, using: { important: true }, notUsing: {} },
  { name: 'DtBox', component: DtBox, ...SCROLLBAR, using: { scrollbar: true }, notUsing: {} },
  { name: 'DtFilterPill', component: DtFilterPill, ...TOOLTIP, using: { startTooltipText: 'Filter' },
    // The clear button, which carries the end tooltip, never renders without showClear.
    notUsing: { endTooltipText: 'Clear', showClear: false } },
  { name: 'DtFilterPill', component: DtFilterPill, ...TOOLTIP, using: { endTooltipText: 'Clear' } },
  // A read-only pill shows a default tooltip.
  { name: 'DtFilterPill', component: DtFilterPill, ...TOOLTIP, using: { readOnly: true } },
  { name: 'DtSplitButton', component: DtSplitButton, ...TOOLTIP, using: { endTooltipText: 'More' }, notUsing: {} },
  // The start half has its own tooltip.
  { name: 'DtSplitButton', component: DtSplitButton, ...TOOLTIP, using: { startTooltipText: 'Call' } },
];

describe('Components that resolve a directive by name', () => {
  let wrapper;
  let info;

  const mountWithout = (component, props) => {
    wrapper = mount(component, { props, attachTo: document.body });
  };

  beforeEach(() => {
    info = vi.spyOn(console, 'info').mockImplementation(() => {});
  });

  afterEach(() => {
    wrapper.unmount();
    vi.restoreAllMocks();
  });

  it.each(COMPONENTS)('$name with $using notes its directive and the line that registers it when the app has not registered it', ({
    name, component, directive, plugin, using,
  }) => {
    mountWithout(component, using);

    expect(info).toHaveBeenCalledWith(expect.stringMatching(
      new RegExp(`^\\[Dialtone\\] ${name}: this app hasn't registered v-${directive}, .*app\\.use\\(${plugin}\\)`),
    ));
  });

  it.each(COMPONENTS.filter(({ notUsing }) => notUsing))('$name does not note its directive while it does not use it', ({
    component, directive, notUsing,
  }) => {
    mountWithout(component, notUsing);

    expect(info).not.toHaveBeenCalledWith(expect.stringContaining(`hasn't registered v-${directive}`));
  });
});

// Vue's render() with no app gives a context whose app is null.
describe('A component rendered outside an app', () => {
  it('renders', () => {
    const container = document.createElement('div');

    expect(() => render(h(DtBox), container)).not.toThrow();
    expect(container.querySelector('[data-qa="dt-box"]')).not.toBeNull();
    render(null, container);
  });
});

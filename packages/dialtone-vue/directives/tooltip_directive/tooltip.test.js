import { flushPromises, mount } from '@vue/test-utils';
import { DtTooltipDirective } from './tooltip.js';
import { getUniqueString } from '@/common/utils';

const MOCK_TOOLTIP_TEXT = 'Tooltip text content';
const MOCK_ANCHOR_TEXT = 'Button placeholder';
const MOCK_TOOLTIP_PROPS = {
  placement: 'bottom-start',
  delay: false,
  message: MOCK_TOOLTIP_TEXT,
  showArrow: false,
};

const WrapperComponent = {
  name: 'wrapper-component',
  template: `
    <div>
      <button :key="id" data-qa="dt-tooltip-placement" v-dt-tooltip:[placement]="MOCK_TOOLTIP_TEXT">{{MOCK_ANCHOR_TEXT}}</button>
      <button :key="id" data-qa="dt-tooltip-object" v-dt-tooltip="MOCK_TOOLTIP_PROPS">{{MOCK_ANCHOR_TEXT}}</button>
      <button :key="id" data-qa="dt-tooltip-changing" v-dt-tooltip:[placement]="tooltipText">{{MOCK_ANCHOR_TEXT}}</button>
      <button :key="id" data-qa="dt-tooltip-mode" v-dt-tooltip.invert="MOCK_TOOLTIP_TEXT">{{MOCK_ANCHOR_TEXT}}</button>
    </div>
  `,

  props: {
    placement: {
      type: String,
      default: 'top',
    },
  },

  data () {
    return {
      id: getUniqueString(),
      MOCK_ANCHOR_TEXT,
      MOCK_TOOLTIP_TEXT,
      MOCK_TOOLTIP_PROPS,
      tooltipText: 'foo',
    };
  },
};

const baseProps = {};

let mockProps = {};

describe('DtTooltipDirective Tests', () => {
  let wrapper;
  let anchorButtonPlacement;
  let anchorButtonObject;
  let anchorButtonChanging;

  const updateWrapper = () => {
    wrapper = mount(WrapperComponent, {
      props: { ...baseProps, ...mockProps },
      global: {
        stubs: {
          transition: false,
        },
        plugins: [DtTooltipDirective],
      },
      attachTo: document.body,
    });

    anchorButtonPlacement = wrapper.find('[data-qa="dt-tooltip-placement"]');
    anchorButtonObject = wrapper.find('[data-qa="dt-tooltip-object"]');
    anchorButtonChanging = wrapper.find('[data-qa="dt-tooltip-changing"]')
  };

  afterEach(() => {
    mockProps = {};
    wrapper.unmount();
  });

  beforeAll(() => {
    // RequestAnimationFrame and cancelAnimationFrame are undefined in the scope
    // Need to mock them to avoid error
    global.requestAnimationFrame = vi.fn();
    global.cancelAnimationFrame = vi.fn();
  });

  afterAll(() => {
    // Restore RequestAnimationFrame and cancelAnimationFrame
    global.requestAnimationFrame = undefined;
    global.cancelAnimationFrame = undefined;
  });

  describe('Presentation Tests', () => {
    describe('when tooltip with placement modifier is open', () => {
      beforeEach(async () => {
        await updateWrapper();
        await flushPromises();
        await anchorButtonPlacement.trigger('mouseenter');
      });

      it('should render the component', () => {
        expect(wrapper.exists()).toBe(true);
      });

      it('should render the tooltip', () => {
        expect(document.body.querySelectorAll('[data-qa="dt-tooltip"]').length).toBe(1);
      });

      it('should render the anchor', () => {
        expect(anchorButtonPlacement.text()).toBe(MOCK_ANCHOR_TEXT);
      });

      it('should render the message', () => {
        expect(document.body.querySelector('[data-qa="dt-tooltip"]').textContent.trim()).toBe(MOCK_TOOLTIP_TEXT);
      });
    });

    describe('when tooltip with object argument is open', () => {
      beforeEach(async () => {
        await updateWrapper();
        await flushPromises();
        await anchorButtonObject.trigger('mouseenter');
      });

      it('should render the component', () => {
        expect(wrapper.exists()).toBe(true);
      });

      it('should render the tooltip', () => {
        expect(document.body.querySelectorAll('[data-qa="dt-tooltip"]').length).toBe(1);
      });

      it('should render the anchor', () => {
        expect(anchorButtonObject.text()).toBe(MOCK_ANCHOR_TEXT);
      });

      it('should render the message', () => {
        expect(document.body.querySelector('[data-qa="dt-tooltip"]').textContent.trim()).toBe(MOCK_TOOLTIP_TEXT);
      });

      it('should pass component props through object syntax', () => {
        expect(anchorButtonObject.element._tippy.popper.querySelector('.tippy-svg-arrow')).toBeNull();
      });
    });

    describe('when tooltip with mode modifier is open', () => {
      beforeEach(async () => {
        document.documentElement.setAttribute('data-dt-mode', 'light');
        await updateWrapper();
        await flushPromises();
        await wrapper.find('[data-qa="dt-tooltip-mode"]').trigger('mouseenter');
      });

      afterEach(() => {
        document.documentElement.removeAttribute('data-dt-mode');
      });

      it('should set data-dt-mode on the tooltip content', () => {
        const tooltips = document.body.querySelectorAll('[data-qa="dt-tooltip"]');
        const modeTooltip = Array.from(tooltips).find(t => t.getAttribute('data-dt-mode'));
        expect(modeTooltip.getAttribute('data-dt-mode')).toBe('dark');
      });
    });

    describe('when the pointer leaves an anchor in test mode', () => {
      it('should hide the tooltip without waiting for the leave delay', async () => {
        await updateWrapper();
        await flushPromises();
        await anchorButtonPlacement.trigger('mouseenter');
        await flushPromises();

        // without this, a leave that cancels the open would also pass the hidden check below
        expect(document.body.querySelector('.tippy-content')?.getAttribute('data-state')).toBe('visible');

        await anchorButtonPlacement.trigger('mouseleave');
        // test mode uses a 0 ms leave delay, so the hide runs on the next timer tick
        await new Promise(resolve => setTimeout(resolve, 0));
        await flushPromises();

        expect(document.body.querySelector('.tippy-content')?.getAttribute('data-state')).not.toBe('visible');
      });
    });

    describe('when tooltip with dynamic argument is open', () => {
      beforeEach(async () => {
        await updateWrapper();
        await flushPromises();
        await anchorButtonChanging.trigger('mouseenter');
      });

      it('should update the message when the argument updates', async () => {
        expect(document.body.querySelector('[data-qa="dt-tooltip"]').textContent.trim()).toBe('foo');
        await wrapper.setData({ tooltipText: 'bar' });
        expect(document.body.querySelector('[data-qa="dt-tooltip"]').textContent.trim()).toBe('bar');
      });

      it('should remove the tooltip when the argument becomes nullish', async () => {
        expect(document.body.querySelector('[data-qa="dt-tooltip"]').textContent.trim()).toBe('foo');
        await wrapper.setData({ tooltipText: null });
        expect(document.body.querySelector('[data-qa="dt-tooltip"]')).toBeNull();
      });
    });
  });
});

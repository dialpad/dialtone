import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { DtChoiceCardGroup, DtChoiceCard } from '@/components/ChoiceCard';

const WARNING_PREFIX = '[Dialtone] DtChoiceCard:';

describe('DtChoiceCard Tests', () => {
  let wrapper;
  let warnSpy;

  // A card needs its group, so tests mount one inside a group whose v-model the host owns.
  // Attached to the document, because a disconnected input doesn't fire change when clicked.
  const updateWrapper = (template, data = {}) => {
    wrapper = mount({
      components: { DtChoiceCardGroup, DtChoiceCard },
      data: () => data,
      template,
    }, { attachTo: document.body });
  };

  const card = index => wrapper.findAll('[data-qa="dt-choice-card"]')[index];
  const input = index => card(index).find('[data-qa="dt-choice-card-input"]');
  const warnings = () => warnSpy.mock.calls.map(([message]) => message);

  beforeEach(() => {
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    // Attached DOM outlives the wrapper, so remove it, as tests of teleporting components do.
    wrapper.unmount();
    vi.restoreAllMocks();
  });

  describe('Presentation Tests', () => {
    it('renders details only while the card is selected', async () => {
      updateWrapper(`
        <dt-choice-card-group v-model="plan" legend="Choose a plan">
          <dt-choice-card value="starter" label="Starter" />
          <dt-choice-card value="team" label="Team">
            <template #details><span data-qa="seats">Seats</span></template>
          </dt-choice-card>
        </dt-choice-card-group>`, { plan: 'starter' });
      expect(wrapper.find('[data-qa="seats"]').exists()).toBe(false);

      input(1).element.click();
      await nextTick();

      expect(card(1).find('[data-qa="seats"]').exists()).toBe(true);
    });

    it('passes labelId, checked and disabled to the end and details slots', () => {
      updateWrapper(`
        <dt-choice-card-group v-model="plan" legend="Choose a plan">
          <dt-choice-card value="starter" label="Starter" />
          <dt-choice-card value="team" label="Team">
            <template #end="props"><span data-qa="end-props">{{ JSON.stringify(props) }}</span></template>
            <template #details="props"><span data-qa="details-props">{{ JSON.stringify(props) }}</span></template>
          </dt-choice-card>
        </dt-choice-card-group>`, { plan: 'team' });

      const labelId = card(1).find('[data-qa="dt-choice-card-label"]').attributes('id');
      const expected = { labelId, checked: true, disabled: false };
      expect(JSON.parse(card(1).find('[data-qa="end-props"]').text())).toEqual(expected);
      expect(JSON.parse(card(1).find('[data-qa="details-props"]').text())).toEqual(expected);
    });

    it('hides the native input behind a controlIndicator, which gets checked, disabled and multiple', () => {
      updateWrapper(`
        <dt-choice-card-group v-model="plan" legend="Choose a plan">
          <dt-choice-card value="starter" label="Starter">
            <template #controlIndicator="props"><span data-qa="indicator-props">{{ JSON.stringify(props) }}</span></template>
          </dt-choice-card>
          <dt-choice-card value="team" label="Team" />
        </dt-choice-card-group>`, { plan: 'starter' });

      const indicator = card(0).find('[data-qa="dt-choice-card-control-indicator"]');
      expect(indicator.attributes('aria-hidden')).toBe('true');
      expect(JSON.parse(indicator.text())).toEqual({ checked: true, disabled: false, multiple: false });
      expect(input(0).classes()).toContain('d-choice-card__input--hidden');
    });
  });

  describe('Accessibility Tests', () => {
    it('names the input with the title alone', () => {
      updateWrapper(`
        <dt-choice-card-group v-model="plan" legend="Choose a plan">
          <dt-choice-card value="starter" label="Starter" description="For one person." />
          <dt-choice-card value="team" label="Team" />
        </dt-choice-card-group>`, { plan: null });

      const label = card(0).find('[data-qa="dt-choice-card-label"]');
      expect(label.attributes('for')).toBe(input(0).attributes('id'));
      expect(label.text()).toBe('Starter');
    });

    it('keeps the input first in the DOM with the control at the end', () => {
      updateWrapper(`
        <dt-choice-card-group v-model="plan" control-position="end" legend="Choose a plan">
          <dt-choice-card value="starter" label="Starter">
            <template #end><button type="button" aria-label="Preview Starter">Preview</button></template>
          </dt-choice-card>
          <dt-choice-card value="team" label="Team" />
        </dt-choice-card-group>`, { plan: null });

      const focusable = card(0).findAll('input, button').map(element => element.element.tagName);
      expect(focusable).toEqual(['INPUT', 'BUTTON']);
    });

    it('marks every input invalid when the group has a critical message', () => {
      updateWrapper(`
        <dt-choice-card-group v-model="plan" legend="Choose a plan" :messages="[{ message: 'Choose a plan', type: 'critical' }]">
          <dt-choice-card value="starter" label="Starter" />
          <dt-choice-card value="team" label="Team" />
        </dt-choice-card-group>`, { plan: null });

      expect([input(0).attributes('aria-invalid'), input(1).attributes('aria-invalid')]).toEqual(['true', 'true']);
    });
  });

  describe('Interactivity Tests', () => {
    it('keeps an end action usable on a disabled card', () => {
      updateWrapper(`
        <dt-choice-card-group v-model="plan" legend="Choose a plan">
          <dt-choice-card value="starter" label="Starter" disabled>
            <template #end="{ labelId }"><button type="button" data-qa="connect" :aria-describedby="labelId">Connect</button></template>
          </dt-choice-card>
          <dt-choice-card value="team" label="Team" />
        </dt-choice-card-group>`, { plan: null });

      expect([input(0).element.disabled, wrapper.find('[data-qa="connect"]').element.matches(':disabled')]).toEqual([true, false]);
    });
  });

  describe('Validation Tests', () => {
    it('warns when used outside a group', () => {
      updateWrapper('<dt-choice-card value="starter" label="Starter" />');

      expect(warnings()).toEqual([`${WARNING_PREFIX} use DtChoiceCard inside DtChoiceCardGroup; it needs the group's name, mode and value.`]);
    });

    it.each([
      ['a link in the description',
        '<template #description><a href="#terms">Terms</a></template>',
        'links, buttons and fields inside .d-choice-card__description sit under the card\'s click target. Move them to the end or details slot.'],
      ['focusable content in the controlIndicator',
        '<template #controlIndicator><button type="button">x</button></template>',
        'the controlIndicator slot has focusable content. It is hidden decoration; the native input is the control. Remove links, buttons, inputs and tabindex from it.'],
      ['an end action that doesn\'t name its option',
        '<template #end><button type="button">Preview</button></template>',
        'an action in the end slot of "Starter" doesn\'t name the option. Use the labelId slot prop (aria-describedby) or include the label text.'],
    ])('warns about %s', (_, slot, message) => {
      updateWrapper(`
        <dt-choice-card-group v-model="plan" legend="Choose a plan">
          <dt-choice-card value="starter" label="Starter">${slot}</dt-choice-card>
          <dt-choice-card value="team" label="Team" />
        </dt-choice-card-group>`, { plan: null });

      expect(warnings()).toEqual([`${WARNING_PREFIX} ${message}`]);
    });
  });
});

import { mount } from '@vue/test-utils';
import { h, nextTick } from 'vue';
import { DtChoiceCardGroup, DtChoiceCard } from '@/components/ChoiceCard';

const WARNING_PREFIX = '[Dialtone] DtChoiceCardGroup:';

const PLANS = `
  <dt-choice-card value="starter" label="Starter" />
  <dt-choice-card value="team" label="Team" />
  <dt-choice-card value="business" label="Business" />
`;

const inForm = markup => `<form data-qa="form">${markup}</form>`;

// Waits past the group's deferred work: its post-mount validity pass, and a form reset (the group
// restores its value after the reset event and the browser's own reset have both run).
const settle = () => new Promise(resolve => setTimeout(resolve, 10));

describe('DtChoiceCardGroup Tests', () => {
  let wrapper;
  let warnSpy;

  // The group is used with DtChoiceCard children, usually with a v-model, so tests mount it inside a host
  // template whose data owns the model, the way an app does. It's attached to the document because a
  // disconnected input doesn't fire change when clicked.
  const updateWrapper = (template, data = {}) => {
    wrapper = mount({
      components: { DtChoiceCardGroup, DtChoiceCard },
      data: () => data,
      template,
    }, { attachTo: document.body });
  };

  const inputs = () => wrapper.findAll('[data-qa="dt-choice-card-input"]');
  const checkedStates = () => inputs().map(input => input.element.checked);
  const lastEmit = () => wrapper.findComponent(DtChoiceCardGroup).emitted('update:modelValue')?.at(-1)?.[0];
  const form = () => wrapper.find('[data-qa="form"]').element;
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
    it('renders native radios sharing one name in a fieldset with a legend', () => {
      updateWrapper(`<dt-choice-card-group v-model="plan" name="plan" legend="Choose a plan">${PLANS}</dt-choice-card-group>`, { plan: null });

      expect(wrapper.find('[data-qa="dt-choice-card-group"]').element.tagName).toBe('FIELDSET');
      expect(wrapper.find('[data-qa="dt-choice-card-group-legend"]').text()).toBe('Choose a plan');
      expect(inputs().map(input => [input.attributes('type'), input.attributes('name')]))
        .toEqual([['radio', 'plan'], ['radio', 'plan'], ['radio', 'plan']]);
    });

    it('renders native checkboxes in multiple mode', () => {
      updateWrapper(`<dt-choice-card-group v-model="plans" multiple legend="Choose plans">${PLANS}</dt-choice-card-group>`, { plans: [] });

      expect(inputs().map(input => input.attributes('type'))).toEqual(['checkbox', 'checkbox', 'checkbox']);
    });

    it('generates one name for every input when none is given', () => {
      updateWrapper(`<dt-choice-card-group v-model="plan" legend="Choose a plan">${PLANS}</dt-choice-card-group>`, { plan: null });

      const names = new Set(inputs().map(input => input.attributes('name')));
      expect(names.size).toBe(1);
      expect([...names][0]).toMatch(/^dt-choice-card-/);
    });

    // As DtStack and DtBox do: token props become modifier classes, never inline styles.
    it.each([
      ['by default', '', ['d-choice-card-group--gap-100', 'd-choice-card-group--item-min-is-250']],
      ['for gap 0 and minimum width 0', 'gap="0" item-min-inline-size="0"', ['d-choice-card-group--gap-0', 'd-choice-card-group--item-min-is-0']],
      ['for other stops', 'gap="200" item-min-inline-size="50p"', ['d-choice-card-group--gap-200', 'd-choice-card-group--item-min-is-50p']],
    ])('sets gap and minimum card width with modifier classes %s', (_, attrs, expected) => {
      updateWrapper(`<dt-choice-card-group v-model="plan" legend="Choose a plan" layout="grid" ${attrs}>${PLANS}</dt-choice-card-group>`, { plan: null });

      const style = wrapper.find('[data-qa="dt-choice-card-group-items"]').element.style;
      expect(wrapper.find('[data-qa="dt-choice-card-group"]').classes()).toEqual(expect.arrayContaining(expected));
      expect([style.getPropertyValue('--choice-card-group-gap'), style.getPropertyValue('--choice-card-group-item-min-inline-size')]).toEqual(['', '']);
    });

    it('states the cap in the group description', () => {
      updateWrapper(`<dt-choice-card-group v-model="plans" multiple :max-selected="2" legend="Choose plans" description="Pick the ones you need.">${PLANS}</dt-choice-card-group>`, { plans: [] });

      // Fluent isolates the count with bidi marks (U+2068, U+2069).
      expect(wrapper.find('[data-qa="dt-choice-card-group-description"]').text()).toBe('Pick the ones you need. Choose up to ⁨2⁩.');
    });

    it('moves the outer corners of joined cards when they are reordered', async () => {
      // jsdom has no layout: stack the cards by their place among their siblings.
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function () {
        const index = this.dataset.qa === 'dt-choice-card' ? [...this.parentElement.children].indexOf(this) : 0;
        const top = index * 50;
        return { top, bottom: top + 48, left: 0, right: 100, width: 100, height: 48, x: 0, y: top };
      });
      updateWrapper(`
        <dt-choice-card-group v-model="plan" gap="0" legend="Choose a plan">
          <dt-choice-card v-for="option in options" :key="option" :value="option" :label="option" />
        </dt-choice-card-group>`, { plan: null, options: ['starter', 'team', 'business'] });
      await nextTick();
      const firstCard = () => wrapper.findAll('[data-qa="dt-choice-card"]')
        .find(card => card.attributes('data-corner')?.includes('start-start'))
        .find('[data-qa="dt-choice-card-input"]').attributes('value');
      expect(firstCard()).toBe('starter');

      wrapper.vm.options = ['business', 'team', 'starter'];
      await nextTick();
      await nextTick();

      expect(firstCard()).toBe('business');
    });

    describe('When the selection moves from one card with details to another', () => {
      // jsdom has no layout or media queries: motion is allowed, and each card reports the row it sits in and
      // a height the test sets. Everything else is 300px tall.
      const heights = new Map();
      const tops = new Map();
      const cardEl = value => wrapper.findAll('[data-qa="dt-choice-card"]')
        .find(card => card.find('[data-qa="dt-choice-card-input"]').attributes('value') === value).element;
      const itemsEl = () => wrapper.find('[data-qa="dt-choice-card-group-items"]').element;
      const finishOpening = value => {
        const details = cardEl(value).querySelector('[data-qa="dt-choice-card-details"]');
        details.dispatchEvent(Object.assign(new Event('transitionend'), { propertyName: 'grid-template-rows' }));
      };
      const CARDS = `
        <dt-choice-card value="starter" label="Starter" style="min-block-size: 10px; box-sizing: border-box">
          <template #details>Seats</template>
        </dt-choice-card>
        <dt-choice-card value="team" label="Team" style="box-sizing: border-box">
          <template #details>Seats</template>
        </dt-choice-card>`;

      beforeEach(() => {
        heights.clear();
        tops.clear();
        vi.stubGlobal('matchMedia', () => ({ matches: false }));
        vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function () {
          const height = heights.get(this) ?? 300;
          const top = tops.get(this) ?? 0;
          return { top, bottom: top + height, left: 0, right: 100, width: 100, height, x: 0, y: top };
        });
      });

      afterEach(() => {
        vi.unstubAllGlobals();
      });

      it('keeps the closing card\'s height in a row until the opening details finish, then gives back its own style', async () => {
        updateWrapper(`<dt-choice-card-group v-model="plan" layout="horizontal" legend="Choose a plan">${CARDS}</dt-choice-card-group>`, { plan: 'starter' });
        await nextTick();
        heights.set(cardEl('starter'), 200);

        wrapper.vm.plan = 'team';
        await nextTick();
        await nextTick();
        expect(cardEl('starter').style.minBlockSize).toBe('200px');

        finishOpening('team');
        expect(cardEl('starter').style.minBlockSize).toBe('10px');
      });

      it('keeps a style the consumer changes while the row is held', async () => {
        updateWrapper(`
          <dt-choice-card-group v-model="plan" layout="horizontal" legend="Choose a plan">
            <dt-choice-card value="starter" label="Starter" :style="starterStyle">
              <template #details>Seats</template>
            </dt-choice-card>
            <dt-choice-card value="team" label="Team" style="box-sizing: border-box">
              <template #details>Seats</template>
            </dt-choice-card>
          </dt-choice-card-group>`, { plan: 'starter', starterStyle: 'min-block-size: 10px; box-sizing: border-box' });
        await nextTick();
        heights.set(cardEl('starter'), 200);
        wrapper.vm.plan = 'team';
        await nextTick();
        await nextTick();

        wrapper.vm.starterStyle = 'min-block-size: 30px; box-sizing: border-box';
        await nextTick();
        finishOpening('team');

        expect(cardEl('starter').style.minBlockSize).toBe('30px');
      });

      // Cards in different rows (a vertical list): the list keeps its height instead of the closing card.
      const switchAcrossRows = async () => {
        updateWrapper(`
          <dt-choice-card-group v-if="shown" v-model="plan" legend="Choose a plan">${CARDS}</dt-choice-card-group>`,
        { plan: 'starter', shown: true });
        await nextTick();
        tops.set(cardEl('team'), 120);
        heights.set(itemsEl(), 240);
        const items = itemsEl();
        // jsdom computes no padding or border widths, so measure the list's border box, as with the cards.
        items.style.boxSizing = 'border-box';
        wrapper.vm.plan = 'team';
        await nextTick();
        await nextTick();
        return items;
      };

      it('keeps the list\'s height instead when the cards sit in different rows', async () => {
        const items = await switchAcrossRows();

        expect(items.style.minBlockSize).toBe('240px');
        expect(cardEl('starter').style.minBlockSize).toBe('10px');
      });

      it('lets go of a held height when the group unmounts', async () => {
        const items = await switchAcrossRows();

        wrapper.vm.shown = false;
        await nextTick();

        expect(items.style.minBlockSize).toBe('');
      });
    });
  });

  describe('Accessibility Tests', () => {
    it('keeps a hidden legend as the group\'s name when showLabel is false', () => {
      updateWrapper(`<dt-choice-card-group v-model="plan" legend="Choose a plan" :show-label="false">${PLANS}</dt-choice-card-group>`, { plan: null });

      expect(wrapper.find('[data-qa="dt-choice-card-group-legend"]').classes()).toContain('d-vi-visible-sr');
    });

    it('names and describes the group with legend and description slots that appear after mount', async () => {
      updateWrapper(`
        <dt-choice-card-group v-model="plan">
          <template v-if="withText" #legend>Choose a plan</template>
          <template v-if="withText" #description>You can change it later.</template>
          ${PLANS}
        </dt-choice-card-group>`, { plan: null, withText: false });

      wrapper.vm.withText = true;
      await nextTick();

      const description = wrapper.find('[data-qa="dt-choice-card-group-description"]');
      expect(wrapper.find('[data-qa="dt-choice-card-group-legend"]').text()).toBe('Choose a plan');
      expect(description.exists()).toBe(true);
      expect(wrapper.find('[data-qa="dt-choice-card-group"]').attributes('aria-describedby')).toBe(description.attributes('id'));
    });

    it('describes the group with its description and its messages', () => {
      updateWrapper(`<dt-choice-card-group v-model="plan" legend="Choose a plan" description="Billed monthly." :messages="[{ message: 'Choose a plan', type: 'critical' }]">${PLANS}</dt-choice-card-group>`, { plan: null });

      const describedBy = wrapper.find('[data-qa="dt-choice-card-group"]').attributes('aria-describedby').split(' ');
      expect(describedBy).toEqual([
        wrapper.find('[data-qa="dt-choice-card-group-description"]').attributes('id'),
        wrapper.find('[data-qa="dt-choice-card-group-messages"]').attributes('id'),
      ]);
    });

    describe('When maxSelected is reached', () => {
      beforeEach(() => {
        updateWrapper(`<dt-choice-card-group v-model="plans" multiple :max-selected="1" legend="Choose plans">${PLANS}</dt-choice-card-group>`, { plans: ['starter'] });
      });

      it('marks the unselected cards aria-disabled, keeping them focusable', () => {
        expect(inputs().map(input => [input.attributes('aria-disabled'), input.element.disabled]))
          .toEqual([[undefined, false], ['true', false], ['true', false]]);
      });
    });
  });

  describe('Interactivity Tests', () => {
    it('emits the selected card\'s declared value, keeping a number a number', async () => {
      updateWrapper(`
        <dt-choice-card-group v-model="seats" legend="Seats">
          <dt-choice-card :value="5" label="Five" />
          <dt-choice-card :value="10" label="Ten" />
        </dt-choice-card-group>`, { seats: null });

      inputs()[1].element.click();
      await nextTick();

      expect(lastEmit()).toBe(10);
    });

    it('emits a new array in card order in multiple mode, whatever the click order', async () => {
      const plans = ['business'];
      updateWrapper(`<dt-choice-card-group v-model="plans" multiple legend="Choose plans">${PLANS}</dt-choice-card-group>`, { plans });

      inputs()[0].element.click();
      await nextTick();

      expect(lastEmit()).toEqual(['starter', 'business']);
      expect(lastEmit()).not.toBe(plans);
    });

    it('keeps a selected value whose card isn\'t rendered, after the rendered ones', async () => {
      updateWrapper(`
        <dt-choice-card-group v-model="plans" multiple legend="Choose plans">
          <dt-choice-card value="starter" label="Starter" />
          <dt-choice-card value="team" label="Team" />
        </dt-choice-card-group>`, { plans: ['enterprise', 'team'] });

      inputs()[0].element.click();
      await nextTick();

      expect(lastEmit()).toEqual(['starter', 'team', 'enterprise']);
    });

    it.each([
      ['single', '', 'starter', [false, true, false]],
      ['multiple', 'multiple', ['starter'], [true, true, false]],
    ])('keeps the user\'s selection when the parent doesn\'t write it back (%s)', async (_, mode, value, expected) => {
      updateWrapper(`<dt-choice-card-group :model-value="plan" ${mode} legend="Choose a plan">${PLANS}</dt-choice-card-group>`, { plan: value });

      inputs()[1].element.click();
      await nextTick();
      await nextTick();

      expect(checkedStates()).toEqual(expected);
    });

    it.each([
      ['single', '', 'business', [false, false, true]],
      ['multiple', 'multiple', ['business'], [false, false, true]],
    ])('shows the parent\'s value whenever it changes, over the user\'s selection (%s)', async (_, mode, value, expected) => {
      updateWrapper(`<dt-choice-card-group v-model="plan" ${mode} legend="Choose a plan">${PLANS}</dt-choice-card-group>`, { plan: mode ? [] : null });
      inputs()[0].element.click();
      await nextTick();

      wrapper.vm.plan = value;
      await nextTick();

      expect(checkedStates()).toEqual(expected);
    });

    describe('Without v-model', () => {
      it.each([
        ['single', '', [false, true, false], ['team']],
        ['multiple', 'multiple', [true, true, false], ['starter', 'team']],
      ])('keeps its own selection and submits it (%s)', async (_, mode, expectedChecked, expectedSubmitted) => {
        updateWrapper(inForm(`<dt-choice-card-group ${mode} name="plan" legend="Choose a plan">${PLANS}</dt-choice-card-group>`));

        if (mode) inputs()[0].element.click();
        inputs()[1].element.click();
        await nextTick();
        await nextTick();

        expect(checkedStates()).toEqual(expectedChecked);
        expect(new FormData(form()).getAll('plan')).toEqual(expectedSubmitted);
      });

      it('starts from a model-value given without v-model', () => {
        updateWrapper(`<dt-choice-card-group model-value="team" legend="Choose a plan">${PLANS}</dt-choice-card-group>`);

        expect(checkedStates()).toEqual([false, true, false]);
      });

      it('clears the multiple-mode requirement once a card is selected', async () => {
        updateWrapper(inForm(`<dt-choice-card-group multiple required name="plan" legend="Choose a plan">${PLANS}</dt-choice-card-group>`));
        await settle();

        inputs()[2].element.click();
        await settle();

        expect(form().checkValidity()).toBe(true);
      });

      it('restores its starting value on form reset', async () => {
        updateWrapper(inForm(`<dt-choice-card-group model-value="team" name="plan" legend="Choose a plan">${PLANS}</dt-choice-card-group>`));
        inputs()[0].element.click();
        await nextTick();

        form().reset();
        await settle();

        expect(checkedStates()).toEqual([false, true, false]);
      });
    });

    describe('before-change', () => {
      const refuse = vi.fn(event => event.preventDefault());
      const groupEvents = () => wrapper.findComponent(DtChoiceCardGroup).emitted();

      afterEach(() => refuse.mockClear());

      it('is cancelable, carries the new value, and comes before the update', async () => {
        const seen = [];
        updateWrapper(`<dt-choice-card-group v-model="plan" legend="Choose a plan" @before-change="onBeforeChange">${PLANS}</dt-choice-card-group>`, {
          plan: 'starter',
          onBeforeChange: event => seen.push([event.cancelable, event.detail.value, lastEmit()]),
        });

        inputs()[1].element.click();
        await nextTick();

        expect(seen).toEqual([[true, 'team', undefined]]);
        expect(lastEmit()).toBe('team');
      });

      it.each([
        ['single', '', 'starter', [true, false, false]],
        ['multiple', 'multiple', ['starter'], [true, false, false]],
      ])('keeps the selection and emits nothing when prevented, on a click (%s)', async (_, mode, value, expected) => {
        updateWrapper(`<dt-choice-card-group v-model="plan" ${mode} legend="Choose a plan" @before-change="refuse">${PLANS}</dt-choice-card-group>`, { plan: value, refuse });

        inputs()[1].element.click();
        await nextTick();
        await nextTick();

        expect(refuse).toHaveBeenCalledTimes(1);
        expect(groupEvents()['update:modelValue']).toBeUndefined();
        expect(checkedStates()).toEqual(expected);
      });

      it.each([
        ['single', '', 'starter', [true, false, false]],
        ['multiple', 'multiple', ['starter'], [true, false, false]],
      ])('keeps the selection when prevented, on a keyboard change (%s)', async (_, mode, value, expected) => {
        updateWrapper(`<dt-choice-card-group v-model="plan" ${mode} legend="Choose a plan" @before-change="refuse">${PLANS}</dt-choice-card-group>`, { plan: value, refuse });

        // An arrow key (radio) or Space (checkbox): the browser changes the input, then fires change.
        inputs()[1].element.checked = true;
        await inputs()[1].trigger('change');
        await nextTick();

        expect(groupEvents()['update:modelValue']).toBeUndefined();
        expect(checkedStates()).toEqual(expected);
      });

      it('shows the current selection in the form while it decides, and the new one once it\'s accepted', async () => {
        const seen = [];
        const formValue = () => new FormData(document.querySelector('[data-qa="form"]')).getAll('plan');
        updateWrapper(inForm(`<dt-choice-card-group v-model="plan" name="plan" legend="Choose a plan" @before-change="before" @update:model-value="after">${PLANS}</dt-choice-card-group>`), {
          plan: 'starter',
          before: () => seen.push(['before-change', formValue()]),
          after: () => seen.push(['update:modelValue', formValue()]),
        });

        inputs()[1].element.click();

        expect(seen).toEqual([['before-change', ['starter']], ['update:modelValue', ['team']]]);
      });

      // The closing details stay in the DOM until the next render; a listener that reads the form must not
      // see the old choice's fields with the new choice.
      it('leaves the old choice\'s details fields out of the form when it emits the new choice', async () => {
        const seen = [];
        updateWrapper(inForm(`
          <dt-choice-card-group v-model="plan" name="plan" legend="Choose a plan" @update:model-value="after">
            <dt-choice-card value="starter" label="Starter">
              <template #details><input name="seats" value="5"></template>
            </dt-choice-card>
            <dt-choice-card value="team" label="Team" />
          </dt-choice-card-group>`), {
          plan: 'starter',
          after: () => seen.push([...new FormData(document.querySelector('[data-qa="form"]')).keys()]),
        });

        inputs()[1].element.click();

        expect(seen).toEqual([['plan']]);
      });

      it('takes a selected card\'s details fields out of the form while the card is disabled', async () => {
        updateWrapper(inForm(`
          <dt-choice-card-group v-model="plan" name="plan" legend="Choose a plan">
            <dt-choice-card value="starter" label="Starter" :disabled="starterDisabled">
              <template #details><input name="seats" value="5"></template>
            </dt-choice-card>
            <dt-choice-card value="team" label="Team" />
          </dt-choice-card-group>`), { plan: 'starter', starterDisabled: false });

        wrapper.vm.starterDisabled = true;
        await nextTick();
        const whileDisabled = [...new FormData(form()).keys()];
        wrapper.vm.starterDisabled = false;
        await nextTick();

        expect([whileDisabled, [...new FormData(form()).keys()]]).toEqual([[], ['plan', 'seats']]);
      });

      it('keeps the details fields out of the form when the card is selected and disabled from the start', async () => {
        updateWrapper(inForm(`
          <dt-choice-card-group v-model="plan" name="plan" legend="Choose a plan">
            <dt-choice-card value="starter" label="Starter" :disabled="starterDisabled">
              <template #details><input name="seats" value="5"></template>
            </dt-choice-card>
            <dt-choice-card value="team" label="Team" />
          </dt-choice-card-group>`), { plan: 'starter', starterDisabled: true });
        await nextTick();
        const atMount = [...new FormData(form()).keys()];

        wrapper.vm.starterDisabled = false;
        await nextTick();

        expect([atMount, [...new FormData(form()).keys()]]).toEqual([[], ['plan', 'seats']]);
      });

      // A fieldset's first legend child is exempt from its disabled state, so details that start with a
      // legend must not get that exemption.
      it('keeps a field inside a legend that starts the details out of the form once the card isn\'t selected', async () => {
        updateWrapper(inForm(`
          <dt-choice-card-group v-model="plan" name="plan" legend="Choose a plan">
            <dt-choice-card value="starter" label="Starter">
              <template #details><legend>Seats <input name="seats" value="5"></legend></template>
            </dt-choice-card>
            <dt-choice-card value="team" label="Team" />
          </dt-choice-card-group>`), { plan: 'starter' });

        inputs()[1].element.click();

        expect([...new FormData(form()).keys()]).toEqual(['plan']);
      });

      it('keeps a details field added while the card is disabled out of the form', async () => {
        updateWrapper(inForm(`
          <dt-choice-card-group v-model="plan" name="plan" legend="Choose a plan">
            <dt-choice-card value="starter" label="Starter" :disabled="starterDisabled">
              <template #details>
                <input name="seats" value="5">
                <input v-if="withNotes" name="notes" value="Billing contact">
              </template>
            </dt-choice-card>
            <dt-choice-card value="team" label="Team" />
          </dt-choice-card-group>`), { plan: 'starter', starterDisabled: true, withNotes: false });
        await nextTick();

        wrapper.vm.withNotes = true;
        await nextTick();

        expect([...new FormData(form()).keys()]).toEqual([]);
      });

      it('keeps a details field the app disabled while the card was disabled', async () => {
        updateWrapper(inForm(`
          <dt-choice-card-group v-model="plan" name="plan" legend="Choose a plan">
            <dt-choice-card value="starter" label="Starter" :disabled="starterDisabled">
              <template #details><input name="seats" value="5" :disabled="seatsDisabled"></template>
            </dt-choice-card>
            <dt-choice-card value="team" label="Team" />
          </dt-choice-card-group>`), { plan: 'starter', starterDisabled: true, seatsDisabled: false });
        await nextTick();

        wrapper.vm.seatsDisabled = true;
        await nextTick();
        wrapper.vm.starterDisabled = false;
        await nextTick();

        expect([...new FormData(form()).keys()]).toEqual(['plan']);
      });

      it('gives the details fields back when the choice returns before the details close', async () => {
        updateWrapper(inForm(`
          <dt-choice-card-group v-model="plan" name="plan" legend="Choose a plan">
            <dt-choice-card value="starter" label="Starter">
              <template #details><input name="seats" value="5"></template>
            </dt-choice-card>
            <dt-choice-card value="team" label="Team" />
          </dt-choice-card-group>`), { plan: 'starter' });

        // Away and back before the group renders.
        inputs()[1].element.click();
        inputs()[0].element.click();
        await nextTick();
        await nextTick();

        expect([...new FormData(form()).keys()]).toEqual(['plan', 'seats']);
      });

      it('keeps the selection without v-model when prevented', async () => {
        updateWrapper(`<dt-choice-card-group model-value="starter" legend="Choose a plan" @before-change="refuse">${PLANS}</dt-choice-card-group>`, { refuse });

        inputs()[1].element.click();
        await nextTick();
        await nextTick();

        expect(checkedStates()).toEqual([true, false, false]);
      });

      describe('When maxSelected is reached', () => {
        const atCap = `<dt-choice-card-group v-model="plans" multiple :max-selected="1" legend="Choose plans" @before-change="refuse">${PLANS}</dt-choice-card-group>`;

        it('keeps a card selected when its deselection is prevented', async () => {
          updateWrapper(atCap, { plans: ['starter'], refuse });

          inputs()[0].element.click();
          await nextTick();
          await nextTick();

          expect(refuse).toHaveBeenCalledTimes(1);
          expect(groupEvents()['update:modelValue']).toBeUndefined();
          expect(checkedStates()).toEqual([true, false, false]);
        });

        it('isn\'t emitted for a blocked card', async () => {
          updateWrapper(atCap, { plans: ['starter'], refuse });

          inputs()[1].element.click();
          await nextTick();

          expect(refuse).not.toHaveBeenCalled();
        });
      });
    });

    describe('When maxSelected is reached', () => {
      beforeEach(() => {
        updateWrapper(`<dt-choice-card-group v-model="plans" multiple :max-selected="1" legend="Choose plans">${PLANS}</dt-choice-card-group>`, { plans: ['starter'] });
      });

      it('cancels selecting another card', async () => {
        inputs()[1].element.click();
        await nextTick();

        expect(wrapper.findComponent(DtChoiceCardGroup).emitted('update:modelValue')).toBeUndefined();
        expect(checkedStates()).toEqual([true, false, false]);
      });

      it('still deselects the selected card', async () => {
        inputs()[0].element.click();
        await nextTick();

        expect(lastEmit()).toEqual([]);
      });

      // The card cancels the click and the group refuses the change: each guard on its own.
      it('cancels the native toggle on a blocked card', () => {
        const click = new MouseEvent('click', { bubbles: true, cancelable: true });
        inputs()[1].element.dispatchEvent(click);

        expect(click.defaultPrevented).toBe(true);
      });

      it('refuses a change that reaches the group from a blocked card', async () => {
        inputs()[1].element.checked = true;
        await inputs()[1].trigger('change');
        await nextTick();

        expect(wrapper.findComponent(DtChoiceCardGroup).emitted('update:modelValue')).toBeUndefined();
        expect(checkedStates()).toEqual([true, false, false]);
      });
    });

    it('emits in card order when a card appears between others after mount', async () => {
      updateWrapper(`
        <dt-choice-card-group v-model="plans" multiple legend="Choose plans">
          <dt-choice-card value="starter" label="Starter" />
          <dt-choice-card v-if="withTeam" value="team" label="Team" />
          <dt-choice-card value="business" label="Business" />
        </dt-choice-card-group>`, { plans: ['business'], withTeam: false });
      wrapper.vm.withTeam = true;
      await nextTick();

      inputs()[1].element.click();
      await nextTick();

      expect(lastEmit()).toEqual(['team', 'business']);
    });

    describe('Form', () => {
      it('submits one entry per selected card in multiple mode', () => {
        updateWrapper(inForm(`<dt-choice-card-group v-model="plans" multiple name="plans" legend="Choose plans">${PLANS}</dt-choice-card-group>`), { plans: ['starter', 'business'] });

        expect(new FormData(form()).getAll('plans')).toEqual(['starter', 'business']);
      });

      it('marks every radio required in single mode', () => {
        updateWrapper(`<dt-choice-card-group v-model="plan" required legend="Choose a plan">${PLANS}</dt-choice-card-group>`, { plan: null });

        expect(inputs().map(input => input.element.required)).toEqual([true, true, true]);
      });

      it('requires at least one card in multiple mode, through the first checkbox only', async () => {
        updateWrapper(`<dt-choice-card-group v-model="plans" multiple required legend="Choose plans">${PLANS}</dt-choice-card-group>`, { plans: [] });
        await nextTick();

        expect(inputs().map(input => input.element.validationMessage)).toEqual(['Choose at least one option.', '', '']);
      });

      it('moves the requirement to a card added before the first one', async () => {
        updateWrapper(`
          <dt-choice-card-group v-model="plans" multiple required legend="Choose plans">
            <dt-choice-card v-if="withFree" value="free" label="Free" />
            <dt-choice-card value="starter" label="Starter" />
            <dt-choice-card value="team" label="Team" />
          </dt-choice-card-group>`, { plans: [], withFree: false });
        await settle();

        wrapper.vm.withFree = true;
        await settle();

        expect(inputs().map(input => input.element.validationMessage)).toEqual(['Choose at least one option.', '', '']);
      });

      // v-model keeps a selected card's value when the card goes away or is disabled, but the form won't submit it.
      it('blocks the form when the only selected card is removed in a required multiple group', async () => {
        updateWrapper(inForm(`
          <dt-choice-card-group v-model="plans" multiple required name="plans" legend="Choose plans">
            <dt-choice-card v-if="withStarter" value="starter" label="Starter" />
            <dt-choice-card value="team" label="Team" />
          </dt-choice-card-group>`), { plans: ['starter'], withStarter: true });
        await settle();

        wrapper.vm.withStarter = false;
        await settle();

        expect([form().checkValidity(), wrapper.vm.plans]).toEqual([false, ['starter']]);
      });

      it('blocks the form when the only selected card is disabled in a required multiple group', async () => {
        updateWrapper(inForm(`
          <dt-choice-card-group v-model="plans" multiple required name="plans" legend="Choose plans">
            <dt-choice-card value="starter" label="Starter" :disabled="starterDisabled" />
            <dt-choice-card value="team" label="Team" />
          </dt-choice-card-group>`), { plans: ['starter'], starterDisabled: false });
        await settle();

        wrapper.vm.starterDisabled = true;
        await settle();

        expect(form().checkValidity()).toBe(false);
      });

      it('blocks the form when the selected card is disabled in a required single group', async () => {
        updateWrapper(inForm(`
          <dt-choice-card-group v-model="plan" required name="plan" legend="Choose a plan">
            <dt-choice-card value="starter" label="Starter" :disabled="starterDisabled" />
            <dt-choice-card value="team" label="Team" />
          </dt-choice-card-group>`), { plan: 'starter', starterDisabled: false });
        await settle();

        wrapper.vm.starterDisabled = true;
        await settle();

        expect([form().checkValidity(), inputs()[1].element.validationMessage]).toEqual([false, 'Choose an option.']);
      });

      it('lets a required single group submit once an enabled card is chosen after the selected one was disabled', async () => {
        updateWrapper(inForm(`
          <dt-choice-card-group v-model="plan" required name="plan" legend="Choose a plan">
            <dt-choice-card value="starter" label="Starter" :disabled="starterDisabled" />
            <dt-choice-card value="team" label="Team" />
          </dt-choice-card-group>`), { plan: 'starter', starterDisabled: false });
        await settle();
        wrapper.vm.starterDisabled = true;
        await settle();

        inputs()[1].element.click();
        await settle();

        expect([form().checkValidity(), inputs().map(input => input.element.validationMessage)]).toEqual([true, ['', '']]);
      });

      describe('When the first card\'s disabled state changes in a required multiple group', () => {
        const requiredGroup = inForm(`
          <dt-choice-card-group v-model="plans" multiple required legend="Choose plans">
            <dt-choice-card value="starter" label="Starter" :disabled="firstDisabled" />
            <dt-choice-card value="team" label="Team" />
            <dt-choice-card value="business" label="Business" />
          </dt-choice-card-group>`);

        // Each test lets the group settle after mount first, so only the disabled change can move the requirement.
        it('moves the requirement to the next enabled card', async () => {
          updateWrapper(requiredGroup, { plans: [], firstDisabled: false });
          await settle();

          wrapper.vm.firstDisabled = true;
          await nextTick();
          await nextTick();

          expect(form().checkValidity()).toBe(false);
        });

        it('moves the requirement back when the card is enabled again', async () => {
          updateWrapper(requiredGroup, { plans: [], firstDisabled: true });
          await settle();

          wrapper.vm.firstDisabled = false;
          await nextTick();
          await nextTick();

          expect(inputs().map(input => input.element.validationMessage)).toEqual(['Choose at least one option.', '', '']);
        });
      });

      it.each([
        ['adding the first card', [], 0, true],
        ['removing the last card', ['starter'], 0, false],
      ])('has up-to-date validity when update:modelValue fires and after, %s', async (_, plans, index, expected) => {
        const seen = [];
        updateWrapper(inForm(`<dt-choice-card-group v-model="plans" multiple required legend="Choose plans" @update:model-value="check">${PLANS}</dt-choice-card-group>`), {
          plans,
          check: () => seen.push(document.querySelector('[data-qa="form"]').checkValidity()),
        });
        await settle();

        inputs()[index].element.click();

        expect(seen).toEqual([expected]);
        await settle();
        expect(form().checkValidity()).toBe(expected);
      });

      it('moves the requirement when the cards are reordered', async () => {
        updateWrapper(inForm(`
          <dt-choice-card-group v-model="plans" multiple required legend="Choose plans">
            <dt-choice-card v-for="option in options" :key="option" :value="option" :label="option" />
          </dt-choice-card-group>`), { plans: [], options: ['starter', 'team', 'business'] });
        await settle();

        wrapper.vm.options = ['business', 'team', 'starter'];
        await settle();

        expect(inputs().map(input => [input.attributes('value'), input.element.validationMessage]))
          .toEqual([['business', 'Choose at least one option.'], ['team', ''], ['starter', '']]);
      });

      it('follows a parent that edits the bound array in place', async () => {
        updateWrapper(inForm(`<dt-choice-card-group v-model="plans" multiple required legend="Choose plans">${PLANS}</dt-choice-card-group>`), { plans: [] });
        await settle();

        wrapper.vm.plans.push('team');
        await settle();

        expect(checkedStates()).toEqual([false, true, false]);
        expect(form().checkValidity()).toBe(true);
      });

      it('disables the fieldset and submits nothing when the group is disabled', () => {
        updateWrapper(inForm(`
          <dt-choice-card-group v-model="plan" name="plan" disabled legend="Choose a plan">
            <dt-choice-card value="starter" label="Starter" />
            <dt-choice-card value="team" label="Team">
              <template #details><input name="seats" value="5"></template>
            </dt-choice-card>
          </dt-choice-card-group>`), { plan: 'team' });

        expect(wrapper.find('[data-qa="dt-choice-card-group"]').element.disabled).toBe(true);
        expect([...new FormData(form()).keys()]).toEqual([]);
      });

      it('shows the reset value in the form when it emits it', async () => {
        const seen = [];
        updateWrapper(inForm(`<dt-choice-card-group v-model="plan" name="plan" legend="Choose a plan" @update:model-value="check">${PLANS}</dt-choice-card-group>`), {
          plan: 'team',
          check: () => seen.push(new FormData(document.querySelector('[data-qa="form"]')).getAll('plan')),
        });
        inputs()[0].element.click();
        await nextTick();
        seen.length = 0;

        form().reset();
        await settle();

        expect(seen).toEqual([['team']]);
      });

      // In a required group the group owns the card inputs' custom validity; apps use `messages` for their errors.
      it('puts its requirement in place of an app\'s messages on the cards of an empty required group', async () => {
        updateWrapper(inForm(`
          <dt-choice-card-group v-model="plans" multiple required name="plans" legend="Choose plans">
            <dt-choice-card value="starter" label="Starter" />
            <dt-choice-card value="team" label="Team" />
            <dt-choice-card value="business" label="Business" :disabled="businessDisabled" />
          </dt-choice-card-group>`), { plans: [], businessDisabled: false });
        await settle();
        inputs().forEach(input => input.element.setCustomValidity('Ask an admin first.'));

        wrapper.vm.businessDisabled = true;
        await settle();
        wrapper.vm.businessDisabled = false;
        await settle();

        expect(inputs().map(input => input.element.validationMessage)).toEqual(['Choose at least one option.', '', '']);
        expect(form().checkValidity()).toBe(false);
      });

      // An outer fieldset bars the inputs from validation while their own disabled state stays false.
      it('lets the form submit when a choice arrives while an outer fieldset is disabled', async () => {
        updateWrapper(`
          <form data-qa="form">
            <fieldset :disabled="sectionDisabled">
              <dt-choice-card-group v-model="plans" multiple required name="plans" legend="Choose plans">${PLANS}</dt-choice-card-group>
            </fieldset>
          </form>`, { plans: [], sectionDisabled: false });
        await settle();

        wrapper.vm.sectionDisabled = true;
        await settle();
        wrapper.vm.plans = ['team'];
        await settle();
        wrapper.vm.sectionDisabled = false;
        await settle();

        expect([form().checkValidity(), inputs().map(input => input.element.validationMessage)]).toEqual([true, ['', '', '']]);
      });

      it('blocks the form when the choice is cleared while an outer fieldset is disabled', async () => {
        updateWrapper(`
          <form data-qa="form">
            <fieldset :disabled="sectionDisabled">
              <dt-choice-card-group v-model="plans" multiple required name="plans" legend="Choose plans">${PLANS}</dt-choice-card-group>
            </fieldset>
          </form>`, { plans: ['team'], sectionDisabled: false });
        await settle();

        wrapper.vm.sectionDisabled = true;
        await settle();
        wrapper.vm.plans = [];
        await settle();
        wrapper.vm.sectionDisabled = false;
        await settle();

        expect(form().checkValidity()).toBe(false);
      });

      // A disabled input reports no validation message, so the group can't read its own message back there.
      it('lets the form submit after the card holding the requirement is disabled, a card is chosen and it\'s enabled again', async () => {
        updateWrapper(inForm(`
          <dt-choice-card-group v-model="plans" multiple required name="plans" legend="Choose plans">
            <dt-choice-card value="starter" label="Starter" :disabled="starterDisabled" />
            <dt-choice-card value="team" label="Team" />
          </dt-choice-card-group>`), { plans: [], starterDisabled: false });
        await settle();

        wrapper.vm.starterDisabled = true;
        await settle();
        inputs()[1].element.click();
        await settle();
        wrapper.vm.starterDisabled = false;
        await settle();

        expect([form().checkValidity(), inputs().map(input => input.element.validationMessage)]).toEqual([true, ['', '']]);
      });

      it('keeps a consumer\'s own checkbox validity in a group that isn\'t required', async () => {
        updateWrapper(inForm(`<dt-choice-card-group v-model="plans" multiple legend="Choose plans">${PLANS}</dt-choice-card-group>`), { plans: [] });
        await settle();
        inputs()[0].element.setCustomValidity('Ask an admin first.');

        inputs()[1].element.click();
        await settle();

        expect(inputs()[0].element.validationMessage).toBe('Ask an admin first.');
      });

      it('keeps a selection made without v-model when the parent passes an equal new array', async () => {
        updateWrapper(`<dt-choice-card-group :model-value="saved ?? []" multiple legend="Choose plans">${PLANS}</dt-choice-card-group><span>{{ tick }}</span>`, { saved: undefined, tick: 0 });
        inputs()[1].element.click();
        await nextTick();

        wrapper.vm.tick++;
        await nextTick();

        expect(checkedStates()).toEqual([false, true, false]);
      });

      it('restores the mount-time value on form reset', async () => {
        updateWrapper(inForm(`<dt-choice-card-group v-model="plan" name="plan" legend="Choose a plan">${PLANS}</dt-choice-card-group>`), { plan: 'team' });
        inputs()[0].element.click();
        await nextTick();

        form().reset();
        await settle();

        expect(wrapper.vm.plan).toBe('team');
        expect(checkedStates()).toEqual([false, true, false]);
      });

      it('keeps a value the parent sets after a reset starts', async () => {
        updateWrapper(inForm(`<dt-choice-card-group v-model="plan" name="plan" legend="Choose a plan">${PLANS}</dt-choice-card-group>`), { plan: 'team' });
        inputs()[0].element.click();
        await nextTick();

        form().reset();
        wrapper.vm.plan = 'business';
        await settle();

        expect(wrapper.vm.plan).toBe('business');
        expect(checkedStates()).toEqual([false, false, true]);
      });

      it('keeps a card chosen after a reset starts', async () => {
        updateWrapper(inForm(`<dt-choice-card-group v-model="plan" name="plan" legend="Choose a plan">${PLANS}</dt-choice-card-group>`), { plan: 'team' });
        inputs()[0].element.click();
        await nextTick();

        form().reset();
        inputs()[2].element.click();
        await settle();

        expect(wrapper.vm.plan).toBe('business');
        expect(checkedStates()).toEqual([false, false, true]);
      });

      describe('When the reset baseline comes from the parent', () => {
        const resettable = inForm(`<dt-choice-card-group v-model="plan" name="plan" legend="Choose a plan">${PLANS}</dt-choice-card-group>`);

        it('uses a value that loads after mount, before anyone changes the selection', async () => {
          updateWrapper(resettable, { plan: null });
          wrapper.vm.plan = 'business';
          await nextTick();
          inputs()[0].element.click();
          await nextTick();

          form().reset();
          await settle();

          expect(wrapper.vm.plan).toBe('business');
        });

        it('follows the parent again after a reset', async () => {
          updateWrapper(resettable, { plan: 'team' });
          inputs()[0].element.click();
          await nextTick();
          form().reset();
          await settle();
          wrapper.vm.plan = 'business';
          await nextTick();
          inputs()[0].element.click();
          await nextTick();

          form().reset();
          await settle();

          expect(wrapper.vm.plan).toBe('business');
        });
      });

      it('resets to an empty array in multiple mode when the group started from null', async () => {
        updateWrapper(inForm(`<dt-choice-card-group v-model="plans" multiple name="plans" legend="Choose plans">${PLANS}</dt-choice-card-group>`), { plans: null });
        inputs()[0].element.click();
        await nextTick();

        form().reset();
        await settle();

        expect(wrapper.vm.plans).toEqual([]);
      });

      it('changes nothing when the reset is cancelled', async () => {
        updateWrapper(inForm(`<dt-choice-card-group v-model="plan" name="plan" legend="Choose a plan">${PLANS}</dt-choice-card-group>`), { plan: 'team' });
        inputs()[0].element.click();
        await nextTick();
        form().addEventListener('reset', event => event.preventDefault());

        form().reset();
        await settle();

        expect(wrapper.vm.plan).toBe('starter');
      });
    });
  });

  describe('Extendability Tests', () => {
    // Some hosts, like Combinator's preview, build the slot content as a new component on every render,
    // so each group render remounts the cards. Their registrations must not render the group again.
    it('settles when its slot content is rebuilt on every render', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      wrapper = mount({
        render: () => h(DtChoiceCardGroup, { modelValue: 'team', legend: 'Choose a plan' }, {
          default: () => h({
            components: { DtChoiceCard },
            template: '<dt-choice-card value="starter" label="Starter" /><dt-choice-card value="team" label="Team" />',
          }),
        }),
      }, { attachTo: document.body });
      await settle();

      const recursion = [...warnSpy.mock.calls, ...errorSpy.mock.calls].flat().map(String)
        .filter(message => message.includes('Maximum recursive updates'));
      expect(recursion).toEqual([]);
    });
  });

  describe('Validation Tests', () => {
    it('warns nothing for ordinary use', () => {
      updateWrapper(`<dt-choice-card-group v-model="plan" legend="Choose a plan">${PLANS}</dt-choice-card-group>`, { plan: null });

      expect(warnings()).toEqual([]);
    });

    it('accepts a gap up to 200 and rejects a larger one', () => {
      const { validator } = DtChoiceCardGroup.props.gap;

      expect(['0', '1', '200', '250', '300', '800'].map(validator)).toEqual([true, true, true, false, false, false]);
    });

    it.each([
      ['a single-choice group with one card',
        '<dt-choice-card-group v-model="plan" legend="Plan"><dt-choice-card value="a" label="A" /></dt-choice-card-group>',
        'a single-choice group with one card has nothing to choose. Use DtCheckbox or DtToggle.'],
      ['an empty group',
        '<dt-choice-card-group v-model="plan" legend="Plan" />',
        'the group has no cards. Render an empty state instead of an empty group.'],
      ['duplicate values',
        '<dt-choice-card-group v-model="plan" legend="Plan"><dt-choice-card value="1" label="A" /><dt-choice-card :value="1" label="B" /></dt-choice-card-group>',
        'duplicate value "1" (values are compared as strings). Give every DtChoiceCard a unique value.'],
      ['an array v-model in single mode',
        `<dt-choice-card-group :model-value="['starter']" legend="Plan">${PLANS}</dt-choice-card-group>`,
        'multiple is false but v-model is an array. Use a single value or null.'],
      ['a single v-model in multiple mode',
        `<dt-choice-card-group model-value="starter" multiple legend="Plan">${PLANS}</dt-choice-card-group>`,
        'multiple is true but v-model is not an array. Use an array (empty for nothing selected).'],
      ['maxSelected without multiple',
        `<dt-choice-card-group v-model="plan" :max-selected="2" legend="Plan">${PLANS}</dt-choice-card-group>`,
        'maxSelected only applies when multiple is true; it is ignored.'],
      ['a child that isn\'t a DtChoiceCard',
        '<dt-choice-card-group v-model="plan" legend="Plan"><dt-choice-card value="a" label="A" /><dt-choice-card value="b" label="B" /><div /></dt-choice-card-group>',
        'use DtChoiceCard as the only direct child of the group; DtRadio, DtCheckbox and other elements are not supported.'],
      ['no legend or accessible name',
        `<dt-choice-card-group v-model="plan">${PLANS}</dt-choice-card-group>`,
        'provide a legend, or aria-label or aria-labelledby, so the group has a name.'],
    ])('warns about %s', (_, template, message) => {
      updateWrapper(template, { plan: null });

      expect(warnings()).toEqual([`${WARNING_PREFIX} ${message}`]);
    });

    it('warns when two groups share a name in one form', () => {
      updateWrapper(inForm(`
        <dt-choice-card-group v-model="a" name="shared" legend="First">${PLANS}</dt-choice-card-group>
        <dt-choice-card-group v-model="b" name="shared" legend="Second">${PLANS}</dt-choice-card-group>`), { a: null, b: null });

      expect(warnings()).toContain(`${WARNING_PREFIX} the name "shared" is shared with inputs outside this group in the same form. Give each question its own name.`);
    });

    it('warns about columns outside the grid layout only when columns is passed', () => {
      updateWrapper(`
        <dt-choice-card-group v-model="plan" legend="Plan">${PLANS}</dt-choice-card-group>
        <dt-choice-card-group v-model="plan" :columns="undefined" legend="Plan">${PLANS}</dt-choice-card-group>
        <dt-choice-card-group v-model="plan" :columns="2" legend="Plan">${PLANS}</dt-choice-card-group>`, { plan: null });

      expect(warnings()).toEqual([`${WARNING_PREFIX} columns only applies when layout is grid; it is ignored.`]);
    });

    it('doesn\'t warn about a value whose card arrives with it', async () => {
      updateWrapper(`<dt-choice-card-group v-model="plan" legend="Plan"><dt-choice-card v-for="card in cards" :key="card" :value="card" :label="card" /></dt-choice-card-group>`, { plan: 'starter', cards: ['starter', 'team'] });
      warnSpy.mockClear();

      wrapper.vm.cards = ['starter', 'team', 'enterprise'];
      wrapper.vm.plan = 'enterprise';
      await nextTick();
      await nextTick();

      expect(warnings()).toEqual([]);
    });

    describe('When the single-mode value has no card', () => {
      const MISSING = `${WARNING_PREFIX} v-model is "enterprise" but no DtChoiceCard has that value, so no card shows as selected. The group keeps the value.`;

      it('keeps the value and warns, naming it', async () => {
        updateWrapper(`<dt-choice-card-group v-model="plan" legend="Choose a plan">${PLANS}</dt-choice-card-group>`, { plan: 'enterprise' });
        await nextTick();

        expect(warnings()).toEqual([MISSING]);
        expect(checkedStates()).toEqual([false, false, false]);
        expect(wrapper.findComponent(DtChoiceCardGroup).emitted('update:modelValue')).toBeUndefined();
      });

      it('warns when the value changes to one with no card', async () => {
        updateWrapper(`<dt-choice-card-group v-model="plan" legend="Choose a plan">${PLANS}</dt-choice-card-group>`, { plan: 'team' });

        wrapper.vm.plan = 'enterprise';
        await nextTick();

        expect(warnings()).toEqual([MISSING]);
      });
    });

    it('warns when required can\'t be met because every card is disabled', () => {
      updateWrapper(`
        <dt-choice-card-group v-model="plans" multiple required legend="Plan">
          <dt-choice-card value="starter" label="Starter" disabled />
          <dt-choice-card value="team" label="Team" disabled />
        </dt-choice-card-group>`, { plans: [] });

      expect(warnings()).toEqual([`${WARNING_PREFIX} required is set but every card is disabled, so nothing can be chosen and the requirement isn't enforced.`]);
    });

    it('checks cards that arrive after mount', async () => {
      updateWrapper(`<dt-choice-card-group v-model="plan" legend="Plan"><dt-choice-card v-for="card in cards" :key="card" :value="card" :label="card" /></dt-choice-card-group>`, { plan: null, cards: [] });
      warnSpy.mockClear();

      wrapper.vm.cards = ['starter', 'team', 'starter'];
      await nextTick();
      await nextTick();

      expect(warnings()).toEqual([`${WARNING_PREFIX} duplicate value "starter" (values are compared as strings). Give every DtChoiceCard a unique value.`]);
    });

    it('warns once per group, however often it updates', async () => {
      updateWrapper(`
        <dt-choice-card-group v-model="plan" :legend="legend">
          <dt-choice-card value="starter" label="Starter" />
          <dt-choice-card value="starter" label="Starter again" />
        </dt-choice-card-group>`, { plan: null, legend: 'Plan' });

      for (const legend of ['Plan A', 'Plan B', 'Plan C']) {
        wrapper.vm.legend = legend;
        await nextTick();
      }

      expect(warnings().filter(message => message.includes('duplicate value'))).toHaveLength(1);
    });

    it('warns when multiple changes after mount', async () => {
      updateWrapper(`<dt-choice-card-group :model-value="null" :multiple="multiple" legend="Plan">${PLANS}</dt-choice-card-group>`, { multiple: false });

      wrapper.vm.multiple = true;
      await nextTick();

      expect(warnings()).toContain(`${WARNING_PREFIX} changing multiple after mount is not supported; the v-model type changes under the consumer.`);
    });
  });
});

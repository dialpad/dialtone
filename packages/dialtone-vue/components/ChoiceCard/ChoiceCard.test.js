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
  const describedBy = index => input(index).attributes('aria-describedby')?.split(' ') ?? [];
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
    it('renders a slot that appears after mount', async () => {
      updateWrapper(`
        <dt-choice-card-group v-model="plan" legend="Choose a plan">
          <dt-choice-card value="starter" label="Starter">
            <template v-if="withIcon" #start><span data-qa="icon">*</span></template>
          </dt-choice-card>
          <dt-choice-card value="team" label="Team" />
        </dt-choice-card-group>`, { plan: null, withIcon: false });

      wrapper.vm.withIcon = true;
      await nextTick();
      await nextTick();

      expect(card(0).find('[data-qa="icon"]').exists()).toBe(true);
      expect(wrapper.find('[data-qa="dt-choice-card-group"]').attributes('data-has-start')).toBe('');
    });

    it('checks a scoped slot with its real slot props', async () => {
      updateWrapper(`
        <dt-choice-card-group v-model="plan" legend="Choose a plan">
          <dt-choice-card value="starter" label="Starter">
            <template #end="{ checked }"><span v-if="checked" data-qa="selected-note">Selected</span></template>
          </dt-choice-card>
          <dt-choice-card value="team" label="Team" />
        </dt-choice-card-group>`, { plan: null });

      expect(card(0).find('[data-qa="dt-choice-card-end"]').exists()).toBe(false);
      input(0).element.click();
      await nextTick();
      await nextTick();

      expect(card(0).find('[data-qa="selected-note"]').exists()).toBe(true);
    });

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

    it('hides the native input behind a controlIndicator, which gets checked, disabled, blocked and multiple', () => {
      updateWrapper(`
        <dt-choice-card-group v-model="plan" legend="Choose a plan">
          <dt-choice-card value="starter" label="Starter">
            <template #controlIndicator="props"><span data-qa="indicator-props">{{ JSON.stringify(props) }}</span></template>
          </dt-choice-card>
          <dt-choice-card value="team" label="Team" />
        </dt-choice-card-group>`, { plan: 'starter' });

      const indicator = card(0).find('[data-qa="dt-choice-card-control-indicator"]');
      expect(indicator.attributes('aria-hidden')).toBe('true');
      expect(JSON.parse(indicator.text())).toEqual({ checked: true, disabled: false, blocked: false, multiple: false });
      expect(input(0).classes()).toContain('d-choice-card__input--hidden');
    });

    describe('When maxSelected is reached', () => {
      beforeEach(() => {
        updateWrapper(`
          <dt-choice-card-group v-model="plans" multiple :max-selected="1" legend="Choose plans">
            <dt-choice-card value="starter" label="Starter" />
            <dt-choice-card value="team" label="Team" description="Shared inboxes.">
              <template #blockEnd>Up to 20 seats</template>
              <template #controlIndicator="props"><span>{{ JSON.stringify(props) }}</span></template>
            </dt-choice-card>
          </dt-choice-card-group>`, { plans: ['starter'] });
      });

      it('shows a blocked card\'s text in the disabled tone, as on a disabled card', () => {
        const tones = ['label', 'description', 'block-end']
          .map(part => card(1).find(`[data-qa="dt-choice-card-${part}"]`))
          .map(part => (part.classes().includes('d-text') ? part : part.find('.d-text')).classes().includes('d-text--tone-disabled'));
        expect(tones).toEqual([true, true, true]);
      });

      it('tells the controlIndicator the card is blocked', () => {
        expect(JSON.parse(card(1).find('[data-qa="dt-choice-card-control-indicator"]').text()))
          .toEqual({ checked: false, disabled: false, blocked: true, multiple: true });
      });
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

    it('describes the input with the description, then labelEnd, blockEnd, end, then the group\'s messages', async () => {
      updateWrapper(`
        <dt-choice-card-group v-model="plan" legend="Choose a plan" :messages="[{ message: 'Choose a plan', type: 'critical' }]">
          <dt-choice-card value="team" label="Team" description="Billed monthly.">
            <template #labelEnd>Recommended</template>
            <template #blockEnd>Up to 20 seats</template>
            <template #end><span>$12</span></template>
          </dt-choice-card>
          <dt-choice-card value="business" label="Business" />
        </dt-choice-card-group>`, { plan: null });
      // The card checks what end holds once it's in the DOM.
      await nextTick();

      const id = selector => wrapper.find(selector).attributes('id');
      expect(input(0).attributes('aria-describedby').split(' ')).toEqual([
        id('[data-qa="dt-choice-card-description"]'),
        id('[data-qa="dt-choice-card-label-end"]'),
        id('[data-qa="dt-choice-card-block-end"]'),
        id('[data-qa="dt-choice-card-end"]'),
        id('[data-qa="dt-choice-card-group-messages"]'),
      ]);
    });

    it('leaves end out of the description when it holds an action, alone or beside a value', async () => {
      updateWrapper(`
        <dt-choice-card-group v-model="plan" legend="Choose a plan">
          <dt-choice-card value="starter" label="Starter" description="For one person.">
            <template #end="{ labelId }"><button type="button" :aria-describedby="labelId">Preview</button></template>
          </dt-choice-card>
          <dt-choice-card value="team" label="Team" description="Shared inboxes.">
            <template #end="{ labelId }"><span>$12</span><a href="#team" :aria-describedby="labelId">Compare</a></template>
          </dt-choice-card>
          <dt-choice-card value="business" label="Business" description="Single sign-on.">
            <template #end><details><summary>$20</summary>Billed yearly.</details></template>
          </dt-choice-card>
        </dt-choice-card-group>`, { plan: null });

      await nextTick();
      const descriptionId = index => card(index).find('[data-qa="dt-choice-card-description"]').attributes('id');
      expect(describedBy(0)).toEqual([descriptionId(0)]);
      expect(describedBy(1)).toEqual([descriptionId(1)]);
      expect(describedBy(2)).toEqual([descriptionId(2)]);
    });

    it('updates the description when end content changes between a value and an action', async () => {
      updateWrapper(`
        <dt-choice-card-group v-model="plan" legend="Choose a plan">
          <dt-choice-card value="starter" label="Starter">
            <template #end="{ labelId }">
              <button v-if="editable" type="button" :aria-describedby="labelId">Edit</button>
              <span v-else>$8</span>
            </template>
          </dt-choice-card>
          <dt-choice-card value="team" label="Team" />
        </dt-choice-card-group>`, { plan: null, editable: false });
      await nextTick();
      const endId = card(0).find('[data-qa="dt-choice-card-end"]').attributes('id');

      expect(describedBy(0)).toEqual([endId]);

      wrapper.vm.editable = true;
      await nextTick();
      await nextTick();
      expect(describedBy(0)).toEqual([]);

      wrapper.vm.editable = false;
      await nextTick();
      await nextTick();
      expect(describedBy(0)).toEqual([endId]);
    });

    it('describes a scoped end slot from what it renders for the card\'s state', async () => {
      updateWrapper(`
        <dt-choice-card-group v-model="plan" legend="Choose a plan">
          <dt-choice-card value="starter" label="Starter">
            <template #end="{ checked, labelId }">
              <button v-if="checked" type="button" :aria-describedby="labelId">Change seats</button>
              <span v-else>From $8</span>
            </template>
          </dt-choice-card>
          <dt-choice-card value="team" label="Team" />
        </dt-choice-card-group>`, { plan: null });
      await nextTick();
      const endId = card(0).find('[data-qa="dt-choice-card-end"]').attributes('id');

      expect(describedBy(0)).toEqual([endId]);

      await input(0).trigger('click');
      await nextTick();
      await nextTick();
      expect(describedBy(0)).toEqual([]);
    });

    it('names its details region after the option, as a group', () => {
      updateWrapper(`
        <dt-choice-card-group v-model="plan" legend="Choose a plan">
          <dt-choice-card value="starter" label="Starter">
            <template #details><input aria-label="Seats"></template>
          </dt-choice-card>
          <dt-choice-card value="team" label="Team" />
        </dt-choice-card-group>`, { plan: 'starter' });

      const details = card(0).find('[data-qa="dt-choice-card-details"]');
      expect(details.attributes('role')).toBe('group');
      expect(details.attributes('aria-labelledby')).toBe(card(0).find('[data-qa="dt-choice-card-label"]').attributes('id'));
    });

    // jsdom has no Tab key, but Tab follows the DOM order checked here.
    it('puts any end action, then its details, next in the Tab order after the input', async () => {
      updateWrapper(`
        <dt-choice-card-group v-model="plan" legend="Choose a plan">
          <dt-choice-card value="starter" label="Starter">
            <template #end><button type="button" data-qa="end-action">Preview</button></template>
            <template #details><input data-qa="details-field"></template>
          </dt-choice-card>
          <dt-choice-card value="team" label="Team" />
        </dt-choice-card-group>`, { plan: null });

      input(0).element.click();
      await nextTick();

      const order = [...card(0).element.querySelectorAll('input, button')].map(el => el.dataset.qa);
      expect(order).toEqual(['dt-choice-card-input', 'end-action', 'details-field']);
    });

    describe('When details disappear while focus is inside them', () => {
      const detailsTemplate = multiple => `
        <dt-choice-card-group v-model="plan" ${multiple ? 'multiple' : ''} legend="Choose a plan">
          <dt-choice-card value="starter" label="Starter">
            <template #details><input data-qa="starter-field"></template>
          </dt-choice-card>
          <dt-choice-card value="team" label="Team">
            <template #details><input data-qa="team-field"></template>
          </dt-choice-card>
        </dt-choice-card-group>`;

      // Vue Test Utils stubs <transition> by default; the leave hooks only run with the real one.
      const updateWithTransition = (template, data) => {
        wrapper = mount({
          components: { DtChoiceCardGroup, DtChoiceCard },
          data: () => data,
          template,
        }, { attachTo: document.body, global: { stubs: { transition: false } } });
      };

      it('moves focus to the newly checked radio in single mode', async () => {
        updateWithTransition(detailsTemplate(false), { plan: 'starter' });
        wrapper.find('[data-qa="starter-field"]').element.focus();

        wrapper.vm.plan = 'team';
        await nextTick();
        await nextTick();

        expect(document.activeElement).toBe(input(1).element);
      });

      it('leaves focus where the page moved it when the details close', async () => {
        wrapper = mount({
          components: { DtChoiceCardGroup, DtChoiceCard },
          data: () => ({ plan: 'starter' }),
          // The page moves focus itself once the selection changes.
          watch: { plan: { handler () { this.$refs.next.focus(); }, flush: 'post' } },
          template: `<div>${detailsTemplate(false)}<button ref="next" data-qa="next">Next</button></div>`,
        }, { attachTo: document.body, global: { stubs: { transition: false } } });
        wrapper.find('[data-qa="starter-field"]').element.focus();

        wrapper.vm.plan = 'team';
        await nextTick();
        await nextTick();
        await nextTick();

        expect(document.activeElement).toBe(wrapper.find('[data-qa="next"]').element);
      });

      it('moves focus to an enabled radio when the newly checked one is disabled', async () => {
        updateWithTransition(`
          <dt-choice-card-group v-model="plan" legend="Choose a plan">
            <dt-choice-card value="starter" label="Starter">
              <template #details><input data-qa="starter-field"></template>
            </dt-choice-card>
            <dt-choice-card value="team" label="Team" />
            <dt-choice-card value="business" label="Business" disabled />
          </dt-choice-card-group>`, { plan: 'starter' });
        wrapper.find('[data-qa="starter-field"]').element.focus();

        wrapper.vm.plan = 'business';
        await nextTick();
        await nextTick();

        expect(document.activeElement).toBe(input(0).element);
      });

      it('moves focus to the checked radio when the focused card is removed', async () => {
        updateWrapper(`
          <dt-choice-card-group v-model="plan" legend="Choose a plan">
            <dt-choice-card v-if="withStarter" value="starter" label="Starter">
              <template #details><input data-qa="starter-field"></template>
            </dt-choice-card>
            <dt-choice-card value="team" label="Team" />
            <dt-choice-card value="business" label="Business" />
          </dt-choice-card-group>`, { plan: 'starter', withStarter: true });
        wrapper.find('[data-qa="starter-field"]').element.focus();

        wrapper.vm.plan = 'team';
        wrapper.vm.withStarter = false;
        await nextTick();
        await nextTick();

        expect(document.activeElement).toBe(input(0).element);
        expect(input(0).attributes('value')).toBe('team');
      });

      it('leaves focus where the page moved it when the focused card is removed', async () => {
        wrapper = mount({
          components: { DtChoiceCardGroup, DtChoiceCard },
          data: () => ({ plan: 'starter', withStarter: true }),
          // The page moves focus itself once the card is gone.
          watch: { withStarter: { handler () { this.$refs.next.focus(); }, flush: 'post' } },
          template: `
            <div>
              <dt-choice-card-group v-model="plan" legend="Choose a plan">
                <dt-choice-card v-if="withStarter" value="starter" label="Starter">
                  <template #details><input data-qa="starter-field"></template>
                </dt-choice-card>
                <dt-choice-card value="team" label="Team" />
              </dt-choice-card-group>
              <button ref="next" data-qa="next">Next</button>
            </div>`,
        }, { attachTo: document.body });
        wrapper.find('[data-qa="starter-field"]').element.focus();

        wrapper.vm.plan = 'team';
        wrapper.vm.withStarter = false;
        await nextTick();
        await nextTick();
        await nextTick();

        expect(document.activeElement).toBe(wrapper.find('[data-qa="next"]').element);
      });

      it('moves focus to the closing card\'s own checkbox in multiple mode', async () => {
        updateWithTransition(detailsTemplate(true), { plan: ['starter', 'team'] });
        wrapper.find('[data-qa="team-field"]').element.focus();

        wrapper.vm.plan = ['starter'];
        await nextTick();
        await nextTick();

        expect(document.activeElement).toBe(input(1).element);
      });

      it('makes the closing region inert and its fields disabled while it animates', async () => {
        updateWithTransition(detailsTemplate(false), { plan: 'starter' });

        wrapper.vm.plan = 'team';
        await nextTick();
        const closing = card(0).find('[data-qa="dt-choice-card-details"]');

        // Disabled through the region's fieldset, which leaves the field's own disabled state alone.
        expect([closing.element.inert, wrapper.find('[data-qa="starter-field"]').element.matches(':disabled')]).toEqual([true, true]);
      });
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

  describe('Extendability Tests', () => {
    // As on DtRadio: attributes and listeners go to the input, class and style to the card.
    it('passes attributes to the input, and class and style to the card', () => {
      updateWrapper(`
        <dt-choice-card-group v-model="plan" legend="Choose a plan">
          <dt-choice-card value="starter" label="Starter" data-test="starter" class="extra" style="order: 1" />
          <dt-choice-card value="team" label="Team" />
        </dt-choice-card-group>`, { plan: null });

      expect(input(0).attributes('data-test')).toBe('starter');
      expect(card(0).attributes('data-test')).toBeUndefined();
      expect(card(0).classes()).toContain('extra');
      expect(card(0).attributes('style')).toBe('order: 1;');
    });

    it('lets a consumer data-qa through and adds a consumer aria-describedby to its own', () => {
      updateWrapper(`
        <dt-choice-card-group v-model="plan" legend="Choose a plan">
          <dt-choice-card value="starter" label="Starter" description="For one person." data-qa="plan-starter" aria-describedby="seat-note" />
          <dt-choice-card value="team" label="Team" />
        </dt-choice-card-group>
        <p id="seat-note">Seats are billed monthly.</p>`, { plan: null });

      const starter = wrapper.find('[data-qa="plan-starter"]');
      const descriptionId = card(0).find('[data-qa="dt-choice-card-description"]').attributes('id');
      expect(starter.element.tagName).toBe('INPUT');
      expect(starter.attributes('aria-describedby').split(' ')).toEqual([descriptionId, 'seat-note']);
    });

    it('keeps the label on a custom input id, and the group in charge of name and type', () => {
      updateWrapper(`
        <dt-choice-card-group v-model="plan" name="plan" legend="Choose a plan">
          <dt-choice-card id="starter-plan" name="other" type="checkbox" value="starter" label="Starter" />
          <dt-choice-card value="team" label="Team" />
        </dt-choice-card-group>`, { plan: null });

      expect(input(0).attributes('id')).toBe('starter-plan');
      expect(card(0).find('[data-qa="dt-choice-card-label"]').attributes('for')).toBe('starter-plan');
      expect([input(0).attributes('name'), input(0).attributes('type')]).toEqual(['plan', 'radio']);
    });
  });

  describe('Validation Tests', () => {
    it('warns when a selected card becomes disabled', async () => {
      updateWrapper(`
        <dt-choice-card-group v-model="plan" legend="Choose a plan">
          <dt-choice-card value="starter" label="Starter" :disabled="locked" />
          <dt-choice-card value="team" label="Team" />
        </dt-choice-card-group>`, { plan: 'starter', locked: false });

      wrapper.vm.locked = true;
      await nextTick();

      expect(warnings()).toEqual([`${WARNING_PREFIX} "Starter" is selected and became disabled. It stays in v-model but a disabled input isn't submitted with the form.`]);
    });

    it('doesn\'t warn when the whole group is disabled with a card selected', async () => {
      updateWrapper(`
        <dt-choice-card-group v-model="plan" :disabled="saving" legend="Choose a plan">
          <dt-choice-card value="starter" label="Starter" />
          <dt-choice-card value="team" label="Team" />
        </dt-choice-card-group>`, { plan: 'starter', saving: false });

      wrapper.vm.saving = true;
      await nextTick();

      expect(warnings()).toEqual([]);
    });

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

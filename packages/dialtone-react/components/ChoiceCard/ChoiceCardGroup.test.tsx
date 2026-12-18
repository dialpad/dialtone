import { useState, type ReactNode } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { MockInstance } from 'vitest';
import { DtChoiceCard, DtChoiceCardGroup, type DtChoiceCardGroupProps } from '.';
import { CHOICE_CARD_GAPS, useChoiceCardGroupContext } from './ChoiceCardConstants';

const WARNING_PREFIX = '[Dialtone] DtChoiceCardGroup:';

const PLANS = (
  <>
    <DtChoiceCard value="starter" label="Starter" />
    <DtChoiceCard value="team" label="Team" />
    <DtChoiceCard value="business" label="Business" />
  </>
);

// The host's data is whatever a test puts in it, as Vue's `data`: each view reads it as the type it needs.
type Data = Record<string, ReturnType<typeof JSON.parse>>;

const inForm = (markup: ReactNode) => <form data-qa="form">{markup}</form>;

// Waits past the group's deferred work: its post-mount validity pass, and a form reset (the group
// restores its value after the reset event and the browser's own reset have both run).
const settle = () => act(async () => {
  await new Promise(resolve => setTimeout(resolve, 10));
});
const nextTick = () => act(async () => {});

describe('DtChoiceCardGroup Tests', () => {
  let warnSpy: MockInstance<typeof console.warn>;
  let host: { data: Data; set: (patch: Data) => Promise<void> };
  const emitted = vi.fn();

  // The group is used with DtChoiceCard children, usually with a value the host owns, so tests render it inside a
  // host whose state owns the model, the way an app does. `view` gets the host's data and a setter for it, as Vue's
  // `data` and `wrapper.vm.x = …`.
  const updateWrapper = (view: (data: Data, set: (patch: Data) => void) => ReactNode, data: Data = {}) => {
    let setData: (patch: Data) => void = () => {};
    let current: Data = data;
    const set = (patch: Data) => setData(patch);
    function Host () {
      const [state, setState] = useState<Data>(data);
      current = state;
      setData = patch => setState(previous => ({ ...previous, ...patch }));
      return <>{view(state, set)}</>;
    }
    const result = render(<Host />);
    host = {
      get data () { return current; },
      set: patch => act(async () => { setData(patch); }),
    };
    return result;
  };

  /** A group whose value the host owns, as `v-model="plan"`. */
  const modelGroup = (
    data: Data,
    set: (patch: Data) => void,
    props: Partial<DtChoiceCardGroupProps> = {},
    children: ReactNode = PLANS,
    field = 'plan',
  ) => (
    <DtChoiceCardGroup
      value={data[field]}
      onValueChange={value => {
        emitted(value);
        set({ [field]: value });
      }}
      legend="Choose a plan"
      {...props}
    >
      {children}
    </DtChoiceCardGroup>
  );

  const inputs = () => screen.getAllByTestId('dt-choice-card-input') as HTMLInputElement[];
  const checkedStates = () => inputs().map(input => input.checked);
  const lastEmit = () => emitted.mock.calls.at(-1)?.[0];
  const form = () => screen.getByTestId('form') as HTMLFormElement;
  const warnings = () => warnSpy.mock.calls.map(([message]) => message);
  const click = (element: Element) => act(() => { fireEvent.click(element); });
  const formKeys = () => [...new FormData(form()).keys()];

  beforeEach(() => {
    emitted.mockClear();
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Presentation Tests', () => {
    it('renders native radios sharing one name in a fieldset with a legend', () => {
      updateWrapper((d, set) => modelGroup(d, set, { name: 'plan' }), { plan: null });

      expect(screen.getByTestId('dt-choice-card-group').tagName).toBe('FIELDSET');
      expect(screen.getByTestId('dt-choice-card-group-legend').textContent).toBe('Choose a plan');
      expect(inputs().map(input => [input.getAttribute('type'), input.getAttribute('name')]))
        .toEqual([['radio', 'plan'], ['radio', 'plan'], ['radio', 'plan']]);
    });

    it('renders native checkboxes in multiple mode', () => {
      updateWrapper((d, set) => modelGroup(d, set, { multiple: true, legend: 'Choose plans' }, PLANS, 'plans'), { plans: [] });

      expect(inputs().map(input => input.getAttribute('type'))).toEqual(['checkbox', 'checkbox', 'checkbox']);
    });

    it('generates one name for every input when none is given', () => {
      updateWrapper((d, set) => modelGroup(d, set), { plan: null });

      const names = new Set(inputs().map(input => input.getAttribute('name')));
      expect(names.size).toBe(1);
      expect([...names][0]).toMatch(/^dt-choice-card-/);
    });

    // As DtStack and DtBox do: token props become modifier classes, never inline styles.
    it.each([
      ['by default', {}, ['d-choice-card-group--gap-100', 'd-choice-card-group--item-min-is-250']],
      ['for gap 0 and minimum width 0', { gap: '0', itemMinInlineSize: '0' }, ['d-choice-card-group--gap-0', 'd-choice-card-group--item-min-is-0']],
      ['for other stops', { gap: '200', itemMinInlineSize: '50p' }, ['d-choice-card-group--gap-200', 'd-choice-card-group--item-min-is-50p']],
    ] as [string, Partial<DtChoiceCardGroupProps>, string[]][])('sets gap and minimum card width with modifier classes %s', (_, attrs, expected) => {
      updateWrapper((d, set) => modelGroup(d, set, { layout: 'grid', ...attrs }), { plan: null });

      const { style } = screen.getByTestId('dt-choice-card-group-items');
      expect([...screen.getByTestId('dt-choice-card-group').classList]).toEqual(expect.arrayContaining(expected));
      expect([style.getPropertyValue('--choice-card-group-gap'), style.getPropertyValue('--choice-card-group-item-min-inline-size')]).toEqual(['', '']);
    });

    it('states the cap in the group description', () => {
      updateWrapper((d, set) => modelGroup(d, set, {
        multiple: true,
        maxSelected: 2,
        legend: 'Choose plans',
        description: 'Pick the ones you need.',
      }, PLANS, 'plans'), { plans: [] });

      // Fluent isolates the count with bidi marks (U+2068, U+2069).
      expect(screen.getByTestId('dt-choice-card-group-description').textContent?.trim()).toBe('Pick the ones you need. Choose up to ⁨2⁩.');
    });

    it('moves the outer corners of joined cards when they are reordered', async () => {
      // jsdom has no layout: stack the cards by their place among their siblings.
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
        const index = this.dataset.qa === 'dt-choice-card' ? [...this.parentElement!.children].indexOf(this) : 0;
        const top = index * 50;
        return { top, bottom: top + 48, left: 0, right: 100, width: 100, height: 48, x: 0, y: top } as DOMRect;
      });
      updateWrapper((d, set) => modelGroup(d, set, { gap: '0' }, (
        (d.options as string[]).map(option => <DtChoiceCard key={option} value={option} label={option} />)
      )), { plan: null, options: ['starter', 'team', 'business'] });
      await nextTick();
      const firstCard = () => screen.getAllByTestId('dt-choice-card')
        .find(card => card.getAttribute('data-corner')?.includes('start-start'))!
        .querySelector('[data-qa="dt-choice-card-input"]')!.getAttribute('value');
      expect(firstCard()).toBe('starter');

      await host.set({ options: ['business', 'team', 'starter'] });
      await nextTick();

      expect(firstCard()).toBe('business');
    });

    describe('When the selection moves from one card with details to another', () => {
      // jsdom has no layout or media queries: motion is allowed, and each card reports the row it sits in and
      // a height the test sets. Everything else is 300px tall.
      const heights = new Map<Element, number>();
      const tops = new Map<Element, number>();
      const cardEl = (value: string) => screen.getAllByTestId('dt-choice-card')
        .find(card => card.querySelector('[data-qa="dt-choice-card-input"]')!.getAttribute('value') === value)!;
      const itemsEl = () => screen.getByTestId('dt-choice-card-group-items');
      const finishOpening = (value: string) => {
        const details = cardEl(value).querySelector('[data-qa="dt-choice-card-details"]')!;
        act(() => {
          details.dispatchEvent(Object.assign(new Event('transitionend'), { propertyName: 'grid-template-rows' }));
        });
      };
      const cards = (starterStyle: Record<string, string> = { minBlockSize: '10px', boxSizing: 'border-box' }) => (
        <>
          <DtChoiceCard value="starter" label="Starter" style={starterStyle} details="Seats" />
          <DtChoiceCard value="team" label="Team" style={{ boxSizing: 'border-box' }} details="Seats" />
        </>
      );

      beforeEach(() => {
        heights.clear();
        tops.clear();
        vi.stubGlobal('matchMedia', () => ({ matches: false }));
        vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
          const height = heights.get(this) ?? 300;
          const top = tops.get(this) ?? 0;
          return { top, bottom: top + height, left: 0, right: 100, width: 100, height, x: 0, y: top } as DOMRect;
        });
      });

      afterEach(() => {
        vi.unstubAllGlobals();
      });

      it('keeps the closing card\'s height in a row until the opening details finish, then gives back its own style', async () => {
        updateWrapper((d, set) => modelGroup(d, set, { layout: 'horizontal' }, cards()), { plan: 'starter' });
        await nextTick();
        heights.set(cardEl('starter'), 200);

        await host.set({ plan: 'team' });
        await nextTick();
        expect((cardEl('starter') as HTMLElement).style.minBlockSize).toBe('200px');

        finishOpening('team');
        expect((cardEl('starter') as HTMLElement).style.minBlockSize).toBe('10px');
      });

      it('keeps a style the consumer changes while the row is held', async () => {
        updateWrapper((d, set) => modelGroup(d, set, { layout: 'horizontal' }, cards(d.starterStyle)), {
          plan: 'starter',
          starterStyle: { minBlockSize: '10px', boxSizing: 'border-box' },
        });
        await nextTick();
        heights.set(cardEl('starter'), 200);
        await host.set({ plan: 'team' });
        await nextTick();

        await host.set({ starterStyle: { minBlockSize: '30px', boxSizing: 'border-box' } });
        finishOpening('team');

        expect((cardEl('starter') as HTMLElement).style.minBlockSize).toBe('30px');
      });

      // Cards in different rows (a vertical list): the list keeps its height instead of the closing card.
      const switchAcrossRows = async () => {
        updateWrapper((d, set) => d.shown && modelGroup(d, set, {}, cards()), { plan: 'starter', shown: true });
        await nextTick();
        tops.set(cardEl('team'), 120);
        heights.set(itemsEl(), 240);
        const items = itemsEl();
        // jsdom computes no padding or border widths, so measure the list's border box, as with the cards.
        items.style.boxSizing = 'border-box';
        await host.set({ plan: 'team' });
        await nextTick();
        return items;
      };

      it('keeps the list\'s height instead when the cards sit in different rows', async () => {
        const items = await switchAcrossRows();

        expect(items.style.minBlockSize).toBe('240px');
        expect((cardEl('starter') as HTMLElement).style.minBlockSize).toBe('10px');
      });

      it('lets go of a held height when the group unmounts', async () => {
        const items = await switchAcrossRows();

        await host.set({ shown: false });

        expect(items.style.minBlockSize).toBe('');
      });
    });
  });

  describe('Accessibility Tests', () => {
    it('keeps a hidden legend as the group\'s name when showLabel is false', () => {
      updateWrapper((d, set) => modelGroup(d, set, { showLabel: false }), { plan: null });

      expect(screen.getByTestId('dt-choice-card-group-legend').classList).toContain('d-vi-visible-sr');
    });

    it('names and describes the group with legend and description slots that appear after mount', async () => {
      updateWrapper((d, set) => modelGroup(d, set, {
        legend: d.withText ? 'Choose a plan' : undefined,
        description: d.withText ? 'You can change it later.' : undefined,
      }), { plan: null, withText: false });

      await host.set({ withText: true });

      const description = screen.getByTestId('dt-choice-card-group-description');
      expect(screen.getByTestId('dt-choice-card-group-legend').textContent).toBe('Choose a plan');
      expect(description).toBeInTheDocument();
      expect(screen.getByTestId('dt-choice-card-group')).toHaveAttribute('aria-describedby', description.getAttribute('id'));
    });

    it('describes the group with its description and its messages', () => {
      updateWrapper((d, set) => modelGroup(d, set, {
        description: 'Billed monthly.',
        messages: [{ message: 'Choose a plan', type: 'critical' }],
      }), { plan: null });

      const describedBy = screen.getByTestId('dt-choice-card-group').getAttribute('aria-describedby')?.split(' ');
      expect(describedBy).toEqual([
        screen.getByTestId('dt-choice-card-group-description').getAttribute('id'),
        screen.getByTestId('dt-choice-card-group-messages').getAttribute('id'),
      ]);
    });

    describe('When maxSelected is reached', () => {
      beforeEach(() => {
        updateWrapper((d, set) => modelGroup(d, set, { multiple: true, maxSelected: 1, legend: 'Choose plans' }, PLANS, 'plans'), { plans: ['starter'] });
      });

      it('marks the unselected cards aria-disabled, keeping them focusable', () => {
        expect(inputs().map(input => [input.getAttribute('aria-disabled') ?? undefined, input.disabled]))
          .toEqual([[undefined, false], ['true', false], ['true', false]]);
      });
    });
  });

  describe('Interactivity Tests', () => {
    it('emits the selected card\'s declared value, keeping a number a number', async () => {
      updateWrapper((d, set) => modelGroup(d, set, { legend: 'Seats' }, (
        <>
          <DtChoiceCard value={5} label="Five" />
          <DtChoiceCard value={10} label="Ten" />
        </>
      ), 'seats'), { seats: null });

      await click(inputs()[1]);

      expect(lastEmit()).toBe(10);
    });

    it('emits a new array in card order in multiple mode, whatever the click order', async () => {
      const plans = ['business'];
      updateWrapper((d, set) => modelGroup(d, set, { multiple: true, legend: 'Choose plans' }, PLANS, 'plans'), { plans });

      await click(inputs()[0]);

      expect(lastEmit()).toEqual(['starter', 'business']);
      expect(lastEmit()).not.toBe(plans);
    });

    it('keeps a selected value whose card isn\'t rendered, after the rendered ones', async () => {
      updateWrapper((d, set) => modelGroup(d, set, { multiple: true, legend: 'Choose plans' }, (
        <>
          <DtChoiceCard value="starter" label="Starter" />
          <DtChoiceCard value="team" label="Team" />
        </>
      ), 'plans'), { plans: ['enterprise', 'team'] });

      await click(inputs()[0]);

      expect(lastEmit()).toEqual(['starter', 'team', 'enterprise']);
    });

    it.each([
      ['single', false, 'starter', [false, true, false]],
      ['multiple', true, ['starter'], [true, true, false]],
    ] as const)('keeps the user\'s selection when the parent doesn\'t write it back (%s)', async (_, multiple, value, expected) => {
      updateWrapper(d => (
        <DtChoiceCardGroup value={d.plan} multiple={multiple} legend="Choose a plan">{PLANS}</DtChoiceCardGroup>
      ), { plan: value });

      await click(inputs()[1]);
      await nextTick();

      expect(checkedStates()).toEqual(expected);
    });

    it.each([
      ['single', false, 'business', [false, false, true]],
      ['multiple', true, ['business'], [false, false, true]],
    ] as const)('shows the parent\'s value whenever it changes, over the user\'s selection (%s)', async (_, multiple, value, expected) => {
      updateWrapper((d, set) => modelGroup(d, set, { multiple }), { plan: multiple ? [] : null });
      await click(inputs()[0]);

      await host.set({ plan: value });

      expect(checkedStates()).toEqual(expected);
    });

    describe('Without v-model', () => {
      it.each([
        ['single', false, [false, true, false], ['team']],
        ['multiple', true, [true, true, false], ['starter', 'team']],
      ] as const)('keeps its own selection and submits it (%s)', async (_, multiple, expectedChecked, expectedSubmitted) => {
        updateWrapper(() => inForm(
          <DtChoiceCardGroup multiple={multiple} name="plan" legend="Choose a plan">{PLANS}</DtChoiceCardGroup>,
        ));

        if (multiple) await click(inputs()[0]);
        await click(inputs()[1]);
        await nextTick();

        expect(checkedStates()).toEqual(expectedChecked);
        expect(new FormData(form()).getAll('plan')).toEqual(expectedSubmitted);
      });

      it('starts from a model-value given without v-model', () => {
        updateWrapper(() => <DtChoiceCardGroup defaultValue="team" legend="Choose a plan">{PLANS}</DtChoiceCardGroup>);

        expect(checkedStates()).toEqual([false, true, false]);
      });

      it('clears the multiple-mode requirement once a card is selected', async () => {
        updateWrapper(() => inForm(
          <DtChoiceCardGroup multiple required name="plan" legend="Choose a plan">{PLANS}</DtChoiceCardGroup>,
        ));
        await settle();

        await click(inputs()[2]);
        await settle();

        expect(form().checkValidity()).toBe(true);
      });

      it('restores its starting value on form reset', async () => {
        updateWrapper(() => inForm(
          <DtChoiceCardGroup defaultValue="team" name="plan" legend="Choose a plan">{PLANS}</DtChoiceCardGroup>,
        ));
        await click(inputs()[0]);

        act(() => { form().reset(); });
        await settle();

        expect(checkedStates()).toEqual([false, true, false]);
      });
    });

    describe('before-change', () => {
      const refuse = vi.fn((event: Event) => event.preventDefault());

      afterEach(() => refuse.mockClear());

      it('is cancelable, carries the new value, and comes before the update', async () => {
        const seen: unknown[] = [];
        updateWrapper((d, set) => modelGroup(d, set, {
          onBeforeChange: event => seen.push([event.cancelable, event.detail.value, lastEmit()]),
        }), { plan: 'starter' });

        await click(inputs()[1]);

        expect(seen).toEqual([[true, 'team', undefined]]);
        expect(lastEmit()).toBe('team');
      });

      it.each([
        ['single', false, 'starter', [true, false, false]],
        ['multiple', true, ['starter'], [true, false, false]],
      ] as const)('keeps the selection and emits nothing when prevented, on a click (%s)', async (_, multiple, value, expected) => {
        updateWrapper((d, set) => modelGroup(d, set, { multiple, onBeforeChange: refuse }), { plan: value });

        await click(inputs()[1]);
        await nextTick();

        expect(refuse).toHaveBeenCalledTimes(1);
        expect(emitted).not.toHaveBeenCalled();
        expect(checkedStates()).toEqual(expected);
      });

      it.each([
        ['single', false, 'starter', [true, false, false]],
        ['multiple', true, ['starter'], [true, false, false]],
      ] as const)('keeps the selection when prevented, on a keyboard change (%s)', async (_, multiple, value, expected) => {
        updateWrapper((d, set) => modelGroup(d, set, { multiple, onBeforeChange: refuse }), { plan: value });

        // An arrow key (radio) or Space (checkbox): the browser changes the input, then fires click, which is where
        // React reports the change.
        await click(inputs()[1]);
        await nextTick();

        expect(emitted).not.toHaveBeenCalled();
        expect(checkedStates()).toEqual(expected);
      });

      it('shows the current selection in the form while it decides, and the new one once it\'s accepted', async () => {
        const seen: unknown[] = [];
        const formValue = () => new FormData(document.querySelector('[data-qa="form"]') as HTMLFormElement).getAll('plan');
        updateWrapper((d, set) => inForm(
          <DtChoiceCardGroup
            value={d.plan}
            onValueChange={value => {
              seen.push(['update:modelValue', formValue()]);
              set({ plan: value });
            }}
            name="plan"
            legend="Choose a plan"
            onBeforeChange={() => seen.push(['before-change', formValue()])}
          >
            {PLANS}
          </DtChoiceCardGroup>,
        ), { plan: 'starter' });

        await click(inputs()[1]);

        expect(seen).toEqual([['before-change', ['starter']], ['update:modelValue', ['team']]]);
      });

      // The closing details stay in the DOM until the next render; a listener that reads the form must not
      // see the old choice's fields with the new choice.
      it('leaves the old choice\'s details fields out of the form when it emits the new choice', async () => {
        const seen: unknown[] = [];
        updateWrapper((d, set) => inForm(
          <DtChoiceCardGroup
            value={d.plan}
            onValueChange={value => {
              seen.push([...new FormData(document.querySelector('[data-qa="form"]') as HTMLFormElement).keys()]);
              set({ plan: value });
            }}
            name="plan"
            legend="Choose a plan"
          >
            <DtChoiceCard value="starter" label="Starter" details={<input name="seats" defaultValue="5" />} />
            <DtChoiceCard value="team" label="Team" />
          </DtChoiceCardGroup>,
        ), { plan: 'starter' });

        await click(inputs()[1]);

        expect(seen).toEqual([['plan']]);
      });

      it('takes a selected card\'s details fields out of the form while the card is disabled', async () => {
        updateWrapper((d, set) => inForm(modelGroup(d, set, { name: 'plan' }, (
          <>
            <DtChoiceCard value="starter" label="Starter" disabled={d.starterDisabled} details={<input name="seats" defaultValue="5" />} />
            <DtChoiceCard value="team" label="Team" />
          </>
        ))), { plan: 'starter', starterDisabled: false });

        await host.set({ starterDisabled: true });
        const whileDisabled = formKeys();
        await host.set({ starterDisabled: false });

        expect([whileDisabled, formKeys()]).toEqual([[], ['plan', 'seats']]);
      });

      it('keeps the details fields out of the form when the card is selected and disabled from the start', async () => {
        updateWrapper((d, set) => inForm(modelGroup(d, set, { name: 'plan' }, (
          <>
            <DtChoiceCard value="starter" label="Starter" disabled={d.starterDisabled} details={<input name="seats" defaultValue="5" />} />
            <DtChoiceCard value="team" label="Team" />
          </>
        ))), { plan: 'starter', starterDisabled: true });
        await nextTick();
        const atMount = formKeys();

        await host.set({ starterDisabled: false });

        expect([atMount, formKeys()]).toEqual([[], ['plan', 'seats']]);
      });

      // A fieldset's first legend child is exempt from its disabled state, so details that start with a
      // legend must not get that exemption.
      it('keeps a field inside a legend that starts the details out of the form once the card isn\'t selected', async () => {
        updateWrapper((d, set) => inForm(modelGroup(d, set, { name: 'plan' }, (
          <>
            <DtChoiceCard value="starter" label="Starter" details={<legend>Seats <input name="seats" defaultValue="5" /></legend>} />
            <DtChoiceCard value="team" label="Team" />
          </>
        ))), { plan: 'starter' });

        await click(inputs()[1]);

        expect(formKeys()).toEqual(['plan']);
      });

      it('keeps a details field added while the card is disabled out of the form', async () => {
        updateWrapper((d, set) => inForm(modelGroup(d, set, { name: 'plan' }, (
          <>
            <DtChoiceCard
              value="starter"
              label="Starter"
              disabled={d.starterDisabled}
              details={(
                <>
                  <input name="seats" defaultValue="5" />
                  {d.withNotes && <input name="notes" defaultValue="Billing contact" />}
                </>
              )}
            />
            <DtChoiceCard value="team" label="Team" />
          </>
        ))), { plan: 'starter', starterDisabled: true, withNotes: false });
        await nextTick();

        await host.set({ withNotes: true });

        expect(formKeys()).toEqual([]);
      });

      it('keeps a details field the app disabled while the card was disabled', async () => {
        updateWrapper((d, set) => inForm(modelGroup(d, set, { name: 'plan' }, (
          <>
            <DtChoiceCard
              value="starter"
              label="Starter"
              disabled={d.starterDisabled}
              details={<input name="seats" defaultValue="5" disabled={d.seatsDisabled} />}
            />
            <DtChoiceCard value="team" label="Team" />
          </>
        ))), { plan: 'starter', starterDisabled: true, seatsDisabled: false });
        await nextTick();

        await host.set({ seatsDisabled: true });
        await host.set({ starterDisabled: false });

        expect(formKeys()).toEqual(['plan']);
      });

      it('gives the details fields back when the choice returns before the details close', async () => {
        updateWrapper((d, set) => inForm(modelGroup(d, set, { name: 'plan' }, (
          <>
            <DtChoiceCard value="starter" label="Starter" details={<input name="seats" defaultValue="5" />} />
            <DtChoiceCard value="team" label="Team" />
          </>
        ))), { plan: 'starter' });

        // Away and back before the group renders.
        act(() => {
          inputs()[1].click();
          inputs()[0].click();
        });
        await nextTick();
        await nextTick();

        expect(formKeys()).toEqual(['plan', 'seats']);
      });

      it('keeps the selection without v-model when prevented', async () => {
        updateWrapper(() => (
          <DtChoiceCardGroup defaultValue="starter" legend="Choose a plan" onBeforeChange={refuse}>{PLANS}</DtChoiceCardGroup>
        ));

        await click(inputs()[1]);
        await nextTick();

        expect(checkedStates()).toEqual([true, false, false]);
      });

      describe('When maxSelected is reached', () => {
        const atCap = (d: Data, set: (patch: Data) => void) => modelGroup(d, set, {
          multiple: true,
          maxSelected: 1,
          legend: 'Choose plans',
          onBeforeChange: refuse,
        }, PLANS, 'plans');

        it('keeps a card selected when its deselection is prevented', async () => {
          updateWrapper(atCap, { plans: ['starter'] });

          await click(inputs()[0]);
          await nextTick();

          expect(refuse).toHaveBeenCalledTimes(1);
          expect(emitted).not.toHaveBeenCalled();
          expect(checkedStates()).toEqual([true, false, false]);
        });

        it('isn\'t emitted for a blocked card', async () => {
          updateWrapper(atCap, { plans: ['starter'] });

          await click(inputs()[1]);

          expect(refuse).not.toHaveBeenCalled();
        });
      });
    });

    describe('When maxSelected is reached', () => {
      beforeEach(() => {
        updateWrapper((d, set) => modelGroup(d, set, { multiple: true, maxSelected: 1, legend: 'Choose plans' }, PLANS, 'plans'), { plans: ['starter'] });
      });

      it('cancels selecting another card', async () => {
        await click(inputs()[1]);

        expect(emitted).not.toHaveBeenCalled();
        expect(checkedStates()).toEqual([true, false, false]);
      });

      it('still deselects the selected card', async () => {
        await click(inputs()[0]);

        expect(lastEmit()).toEqual([]);
      });

      // The card cancels the click and the group refuses the change: each guard on its own.
      it('cancels the native toggle on a blocked card', () => {
        const event = new MouseEvent('click', { bubbles: true, cancelable: true });
        act(() => { inputs()[1].dispatchEvent(event); });

        expect(event.defaultPrevented).toBe(true);
      });

      it('refuses a change that reaches the group from a blocked card', async () => {
        // React reports a change from the click, which the blocked card cancels: nothing reaches the group.
        await click(inputs()[1]);
        await nextTick();

        expect(emitted).not.toHaveBeenCalled();
        expect(checkedStates()).toEqual([true, false, false]);
      });
    });

    it('emits in card order when a card appears between others after mount', async () => {
      updateWrapper((d, set) => modelGroup(d, set, { multiple: true, legend: 'Choose plans' }, (
        <>
          <DtChoiceCard value="starter" label="Starter" />
          {d.withTeam && <DtChoiceCard value="team" label="Team" />}
          <DtChoiceCard value="business" label="Business" />
        </>
      ), 'plans'), { plans: ['business'], withTeam: false });
      await host.set({ withTeam: true });

      await click(inputs()[1]);

      expect(lastEmit()).toEqual(['team', 'business']);
    });

    describe('Form', () => {
      it('submits one entry per selected card in multiple mode', () => {
        updateWrapper((d, set) => inForm(modelGroup(d, set, { multiple: true, name: 'plans', legend: 'Choose plans' }, PLANS, 'plans')), { plans: ['starter', 'business'] });

        expect(new FormData(form()).getAll('plans')).toEqual(['starter', 'business']);
      });

      it('marks every radio required in single mode', () => {
        updateWrapper((d, set) => modelGroup(d, set, { required: true }), { plan: null });

        expect(inputs().map(input => input.required)).toEqual([true, true, true]);
      });

      it('requires at least one card in multiple mode, through the first checkbox only', async () => {
        updateWrapper((d, set) => modelGroup(d, set, { multiple: true, required: true, legend: 'Choose plans' }, PLANS, 'plans'), { plans: [] });
        await nextTick();

        expect(inputs().map(input => input.validationMessage)).toEqual(['Choose at least one option.', '', '']);
      });

      it('moves the requirement to a card added before the first one', async () => {
        updateWrapper((d, set) => modelGroup(d, set, { multiple: true, required: true, legend: 'Choose plans' }, (
          <>
            {d.withFree && <DtChoiceCard value="free" label="Free" />}
            <DtChoiceCard value="starter" label="Starter" />
            <DtChoiceCard value="team" label="Team" />
          </>
        ), 'plans'), { plans: [], withFree: false });
        await settle();

        await host.set({ withFree: true });
        await settle();

        expect(inputs().map(input => input.validationMessage)).toEqual(['Choose at least one option.', '', '']);
      });

      // The value keeps a selected card's value when the card goes away or is disabled, but the form won't submit it.
      it('blocks the form when the only selected card is removed in a required multiple group', async () => {
        updateWrapper((d, set) => inForm(modelGroup(d, set, { multiple: true, required: true, name: 'plans', legend: 'Choose plans' }, (
          <>
            {d.withStarter && <DtChoiceCard value="starter" label="Starter" />}
            <DtChoiceCard value="team" label="Team" />
          </>
        ), 'plans')), { plans: ['starter'], withStarter: true });
        await settle();

        await host.set({ withStarter: false });
        await settle();

        expect([form().checkValidity(), host.data.plans]).toEqual([false, ['starter']]);
      });

      it('blocks the form when the only selected card is disabled in a required multiple group', async () => {
        updateWrapper((d, set) => inForm(modelGroup(d, set, { multiple: true, required: true, name: 'plans', legend: 'Choose plans' }, (
          <>
            <DtChoiceCard value="starter" label="Starter" disabled={d.starterDisabled} />
            <DtChoiceCard value="team" label="Team" />
          </>
        ), 'plans')), { plans: ['starter'], starterDisabled: false });
        await settle();

        await host.set({ starterDisabled: true });
        await settle();

        expect(form().checkValidity()).toBe(false);
      });

      it('blocks the form when the selected card is disabled in a required single group', async () => {
        updateWrapper((d, set) => inForm(modelGroup(d, set, { required: true, name: 'plan' }, (
          <>
            <DtChoiceCard value="starter" label="Starter" disabled={d.starterDisabled} />
            <DtChoiceCard value="team" label="Team" />
          </>
        ))), { plan: 'starter', starterDisabled: false });
        await settle();

        await host.set({ starterDisabled: true });
        await settle();

        expect([form().checkValidity(), inputs()[1].validationMessage]).toEqual([false, 'Choose an option.']);
      });

      it('lets a required single group submit once an enabled card is chosen after the selected one was disabled', async () => {
        updateWrapper((d, set) => inForm(modelGroup(d, set, { required: true, name: 'plan' }, (
          <>
            <DtChoiceCard value="starter" label="Starter" disabled={d.starterDisabled} />
            <DtChoiceCard value="team" label="Team" />
          </>
        ))), { plan: 'starter', starterDisabled: false });
        await settle();
        await host.set({ starterDisabled: true });
        await settle();

        await click(inputs()[1]);
        await settle();

        expect([form().checkValidity(), inputs().map(input => input.validationMessage)]).toEqual([true, ['', '']]);
      });

      describe('When the first card\'s disabled state changes in a required multiple group', () => {
        const requiredGroup = (d: Data, set: (patch: Data) => void) => inForm(modelGroup(d, set, { multiple: true, required: true, legend: 'Choose plans' }, (
          <>
            <DtChoiceCard value="starter" label="Starter" disabled={d.firstDisabled} />
            <DtChoiceCard value="team" label="Team" />
            <DtChoiceCard value="business" label="Business" />
          </>
        ), 'plans'));

        // Each test lets the group settle after mount first, so only the disabled change can move the requirement.
        it('moves the requirement to the next enabled card', async () => {
          updateWrapper(requiredGroup, { plans: [], firstDisabled: false });
          await settle();

          await host.set({ firstDisabled: true });
          await nextTick();

          expect(form().checkValidity()).toBe(false);
        });

        it('moves the requirement back when the card is enabled again', async () => {
          updateWrapper(requiredGroup, { plans: [], firstDisabled: true });
          await settle();

          await host.set({ firstDisabled: false });
          await nextTick();

          expect(inputs().map(input => input.validationMessage)).toEqual(['Choose at least one option.', '', '']);
        });
      });

      it.each([
        ['adding the first card', [], 0, true],
        ['removing the last card', ['starter'], 0, false],
      ])('has up-to-date validity when update:modelValue fires and after, %s', async (_, plans, index, expected) => {
        const seen: boolean[] = [];
        updateWrapper((d, set) => inForm(
          <DtChoiceCardGroup
            value={d.plans}
            onValueChange={value => {
              seen.push((document.querySelector('[data-qa="form"]') as HTMLFormElement).checkValidity());
              set({ plans: value });
            }}
            multiple
            required
            legend="Choose plans"
          >
            {PLANS}
          </DtChoiceCardGroup>,
        ), { plans });
        await settle();

        await click(inputs()[index]);

        expect(seen).toEqual([expected]);
        await settle();
        expect(form().checkValidity()).toBe(expected);
      });

      it('moves the requirement when the cards are reordered', async () => {
        updateWrapper((d, set) => inForm(modelGroup(d, set, { multiple: true, required: true, legend: 'Choose plans' }, (
          (d.options as string[]).map(option => <DtChoiceCard key={option} value={option} label={option} />)
        ), 'plans')), { plans: [], options: ['starter', 'team', 'business'] });
        await settle();

        await host.set({ options: ['business', 'team', 'starter'] });
        await settle();

        expect(inputs().map(input => [input.getAttribute('value'), input.validationMessage]))
          .toEqual([['business', 'Choose at least one option.'], ['team', ''], ['starter', '']]);
      });

      it('follows a parent that edits the bound array in place', async () => {
        updateWrapper((d, set) => inForm(modelGroup(d, set, { multiple: true, required: true, legend: 'Choose plans' }, PLANS, 'plans')), { plans: [], tick: 0 });
        await settle();

        host.data.plans.push('team');
        await host.set({ tick: 1 });
        await settle();

        expect(checkedStates()).toEqual([false, true, false]);
        expect(form().checkValidity()).toBe(true);
      });

      it('disables the fieldset and submits nothing when the group is disabled', () => {
        updateWrapper((d, set) => inForm(modelGroup(d, set, { name: 'plan', disabled: true }, (
          <>
            <DtChoiceCard value="starter" label="Starter" />
            <DtChoiceCard value="team" label="Team" details={<input name="seats" defaultValue="5" />} />
          </>
        ))), { plan: 'team' });

        expect((screen.getByTestId('dt-choice-card-group') as HTMLFieldSetElement).disabled).toBe(true);
        expect(formKeys()).toEqual([]);
      });

      it('shows the reset value in the form when it emits it', async () => {
        const seen: unknown[] = [];
        updateWrapper((d, set) => inForm(
          <DtChoiceCardGroup
            value={d.plan}
            onValueChange={value => {
              seen.push(new FormData(document.querySelector('[data-qa="form"]') as HTMLFormElement).getAll('plan'));
              set({ plan: value });
            }}
            name="plan"
            legend="Choose a plan"
          >
            {PLANS}
          </DtChoiceCardGroup>,
        ), { plan: 'team' });
        await click(inputs()[0]);
        seen.length = 0;

        act(() => { form().reset(); });
        await settle();

        expect(seen).toEqual([['team']]);
      });

      // In a required group the group owns the card inputs' custom validity; apps use `messages` for their errors.
      it('puts its requirement in place of an app\'s messages on the cards of an empty required group', async () => {
        updateWrapper((d, set) => inForm(modelGroup(d, set, { multiple: true, required: true, name: 'plans', legend: 'Choose plans' }, (
          <>
            <DtChoiceCard value="starter" label="Starter" />
            <DtChoiceCard value="team" label="Team" />
            <DtChoiceCard value="business" label="Business" disabled={d.businessDisabled} />
          </>
        ), 'plans')), { plans: [], businessDisabled: false });
        await settle();
        inputs().forEach(input => input.setCustomValidity('Ask an admin first.'));

        await host.set({ businessDisabled: true });
        await settle();
        await host.set({ businessDisabled: false });
        await settle();

        expect(inputs().map(input => input.validationMessage)).toEqual(['Choose at least one option.', '', '']);
        expect(form().checkValidity()).toBe(false);
      });

      // An outer fieldset bars the inputs from validation while their own disabled state stays false.
      it('lets the form submit when a choice arrives while an outer fieldset is disabled', async () => {
        updateWrapper((d, set) => (
          <form data-qa="form">
            <fieldset disabled={d.sectionDisabled}>
              {modelGroup(d, set, { multiple: true, required: true, name: 'plans', legend: 'Choose plans' }, PLANS, 'plans')}
            </fieldset>
          </form>
        ), { plans: [], sectionDisabled: false });
        await settle();

        await host.set({ sectionDisabled: true });
        await settle();
        await host.set({ plans: ['team'] });
        await settle();
        await host.set({ sectionDisabled: false });
        await settle();

        expect([form().checkValidity(), inputs().map(input => input.validationMessage)]).toEqual([true, ['', '', '']]);
      });

      it('blocks the form when the choice is cleared while an outer fieldset is disabled', async () => {
        updateWrapper((d, set) => (
          <form data-qa="form">
            <fieldset disabled={d.sectionDisabled}>
              {modelGroup(d, set, { multiple: true, required: true, name: 'plans', legend: 'Choose plans' }, PLANS, 'plans')}
            </fieldset>
          </form>
        ), { plans: ['team'], sectionDisabled: false });
        await settle();

        await host.set({ sectionDisabled: true });
        await settle();
        await host.set({ plans: [] });
        await settle();
        await host.set({ sectionDisabled: false });
        await settle();

        expect(form().checkValidity()).toBe(false);
      });

      // A disabled input reports no validation message, so the group can't read its own message back there.
      it('lets the form submit after the card holding the requirement is disabled, a card is chosen and it\'s enabled again', async () => {
        updateWrapper((d, set) => inForm(modelGroup(d, set, { multiple: true, required: true, name: 'plans', legend: 'Choose plans' }, (
          <>
            <DtChoiceCard value="starter" label="Starter" disabled={d.starterDisabled} />
            <DtChoiceCard value="team" label="Team" />
          </>
        ), 'plans')), { plans: [], starterDisabled: false });
        await settle();

        await host.set({ starterDisabled: true });
        await settle();
        await click(inputs()[1]);
        await settle();
        await host.set({ starterDisabled: false });
        await settle();

        expect([form().checkValidity(), inputs().map(input => input.validationMessage)]).toEqual([true, ['', '']]);
      });

      it('keeps a consumer\'s own checkbox validity in a group that isn\'t required', async () => {
        updateWrapper((d, set) => inForm(modelGroup(d, set, { multiple: true, legend: 'Choose plans' }, PLANS, 'plans')), { plans: [] });
        await settle();
        inputs()[0].setCustomValidity('Ask an admin first.');

        await click(inputs()[1]);
        await settle();

        expect(inputs()[0].validationMessage).toBe('Ask an admin first.');
      });

      it('keeps a selection made without v-model when the parent passes an equal new array', async () => {
        updateWrapper(d => (
          <>
            <DtChoiceCardGroup value={d.saved ?? []} multiple legend="Choose plans">{PLANS}</DtChoiceCardGroup>
            <span>{d.tick}</span>
          </>
        ), { saved: undefined, tick: 0 });
        await click(inputs()[1]);

        await host.set({ tick: 1 });

        expect(checkedStates()).toEqual([false, true, false]);
      });

      it('restores the mount-time value on form reset', async () => {
        updateWrapper((d, set) => inForm(modelGroup(d, set, { name: 'plan' })), { plan: 'team' });
        await click(inputs()[0]);

        act(() => { form().reset(); });
        await settle();

        expect(host.data.plan).toBe('team');
        expect(checkedStates()).toEqual([false, true, false]);
      });

      it('keeps a value the parent sets after a reset starts', async () => {
        updateWrapper((d, set) => inForm(modelGroup(d, set, { name: 'plan' })), { plan: 'team' });
        await click(inputs()[0]);

        act(() => { form().reset(); });
        await host.set({ plan: 'business' });
        await settle();

        expect(host.data.plan).toBe('business');
        expect(checkedStates()).toEqual([false, false, true]);
      });

      it('keeps a card chosen after a reset starts', async () => {
        updateWrapper((d, set) => inForm(modelGroup(d, set, { name: 'plan' })), { plan: 'team' });
        await click(inputs()[0]);

        act(() => { form().reset(); });
        await click(inputs()[2]);
        await settle();

        expect(host.data.plan).toBe('business');
        expect(checkedStates()).toEqual([false, false, true]);
      });

      describe('When the reset baseline comes from the parent', () => {
        const resettable = (d: Data, set: (patch: Data) => void) => inForm(modelGroup(d, set, { name: 'plan' }));

        it('uses a value that loads after mount, before anyone changes the selection', async () => {
          updateWrapper(resettable, { plan: null });
          await host.set({ plan: 'business' });
          await click(inputs()[0]);

          act(() => { form().reset(); });
          await settle();

          expect(host.data.plan).toBe('business');
        });

        it('follows the parent again after a reset', async () => {
          updateWrapper(resettable, { plan: 'team' });
          await click(inputs()[0]);
          act(() => { form().reset(); });
          await settle();
          await host.set({ plan: 'business' });
          await click(inputs()[0]);

          act(() => { form().reset(); });
          await settle();

          expect(host.data.plan).toBe('business');
        });
      });

      it('resets to an empty array in multiple mode when the group started from null', async () => {
        updateWrapper((d, set) => inForm(modelGroup(d, set, { multiple: true, name: 'plans', legend: 'Choose plans' }, PLANS, 'plans')), { plans: null });
        await click(inputs()[0]);

        act(() => { form().reset(); });
        await settle();

        expect(host.data.plans).toEqual([]);
      });

      it('changes nothing when the reset is cancelled', async () => {
        updateWrapper((d, set) => inForm(modelGroup(d, set, { name: 'plan' })), { plan: 'team' });
        await click(inputs()[0]);
        form().addEventListener('reset', event => event.preventDefault());

        act(() => { form().reset(); });
        await settle();

        expect(host.data.plan).toBe('starter');
      });
    });
  });

  describe('Extendability Tests', () => {
    // Some hosts, like Combinator's preview, build the slot content as a new component on every render,
    // so each group render remounts the cards. Their registrations must not render the group again.
    it('settles when its slot content is rebuilt on every render', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      function Rebuilt () {
        const [tick, setTick] = useState(0);
        // A new component type on every render, so every render remounts the cards.
        const Cards = () => (
          <>
            <DtChoiceCard value="starter" label="Starter" />
            <DtChoiceCard value="team" label="Team" />
          </>
        );
        return (
          <>
            <DtChoiceCardGroup value="team" legend="Choose a plan"><Cards /></DtChoiceCardGroup>
            <button type="button" onClick={() => setTick(tick + 1)}>Render again</button>
          </>
        );
      }
      render(<Rebuilt />);
      await settle();
      await click(screen.getByRole('button', { name: 'Render again' }));
      await settle();

      const recursion = [...warnSpy.mock.calls, ...errorSpy.mock.calls].flat().map(String)
        .filter(message => message.includes('Maximum update depth'));
      expect(recursion).toEqual([]);
    });
  });

  describe('Validation Tests', () => {
    it('warns nothing for ordinary use', () => {
      updateWrapper((d, set) => modelGroup(d, set), { plan: null });

      expect(warnings()).toEqual([]);
    });

    it('accepts a gap up to 200 and rejects a larger one', () => {
      // The gap type is the validator: a stop beyond 200 is a type error.
      // @ts-expect-error 250 is beyond DtStack's gap stops, which end at 200 here
      const tooLarge: DtChoiceCardGroupProps['gap'] = '250';
      const gaps: readonly string[] = CHOICE_CARD_GAPS;

      expect(['0', '1', '200', String(tooLarge), '300', '800'].map(gap => gaps.includes(gap))).toEqual([true, true, true, false, false, false]);
    });

    it.each([
      ['a single-choice group with one card',
        <DtChoiceCardGroup value={null} legend="Plan"><DtChoiceCard value="a" label="A" /></DtChoiceCardGroup>,
        'a single-choice group with one card has nothing to choose. Use DtCheckbox or DtToggle.'],
      ['an empty group',
        <DtChoiceCardGroup value={null} legend="Plan" />,
        'the group has no cards. Render an empty state instead of an empty group.'],
      ['duplicate values',
        <DtChoiceCardGroup value={null} legend="Plan"><DtChoiceCard value="1" label="A" /><DtChoiceCard value={1} label="B" /></DtChoiceCardGroup>,
        'duplicate value "1" (values are compared as strings). Give every DtChoiceCard a unique value.'],
      ['an array v-model in single mode',
        <DtChoiceCardGroup value={['starter']} legend="Plan">{PLANS}</DtChoiceCardGroup>,
        'multiple is false but v-model is an array. Use a single value or null.'],
      ['a single v-model in multiple mode',
        <DtChoiceCardGroup value="starter" multiple legend="Plan">{PLANS}</DtChoiceCardGroup>,
        'multiple is true but v-model is not an array. Use an array (empty for nothing selected).'],
      ['maxSelected without multiple',
        <DtChoiceCardGroup value={null} maxSelected={2} legend="Plan">{PLANS}</DtChoiceCardGroup>,
        'maxSelected only applies when multiple is true; it is ignored.'],
      ['a child that isn\'t a DtChoiceCard',
        <DtChoiceCardGroup value={null} legend="Plan"><DtChoiceCard value="a" label="A" /><DtChoiceCard value="b" label="B" /><div /></DtChoiceCardGroup>,
        'use DtChoiceCard as the only direct child of the group; DtRadio, DtCheckbox and other elements are not supported.'],
      ['no legend or accessible name',
        <DtChoiceCardGroup value={null}>{PLANS}</DtChoiceCardGroup>,
        'provide a legend, or aria-label or aria-labelledby, so the group has a name.'],
    ])('warns about %s', (_, element, message) => {
      render(element);

      expect(warnings()).toEqual([`${WARNING_PREFIX} ${message}`]);
    });

    it('warns when two groups share a name in one form', () => {
      render(inForm(
        <>
          <DtChoiceCardGroup value={null} name="shared" legend="First">{PLANS}</DtChoiceCardGroup>
          <DtChoiceCardGroup value={null} name="shared" legend="Second">{PLANS}</DtChoiceCardGroup>
        </>,
      ));

      expect(warnings()).toContain(`${WARNING_PREFIX} the name "shared" is shared with inputs outside this group in the same form. Give each question its own name.`);
    });

    it('warns about columns outside the grid layout only when columns is passed', () => {
      render(
        <>
          <DtChoiceCardGroup value={null} legend="Plan">{PLANS}</DtChoiceCardGroup>
          <DtChoiceCardGroup value={null} columns={undefined} legend="Plan">{PLANS}</DtChoiceCardGroup>
          <DtChoiceCardGroup value={null} columns={2} legend="Plan">{PLANS}</DtChoiceCardGroup>
        </>,
      );

      expect(warnings()).toEqual([`${WARNING_PREFIX} columns only applies when layout is grid; it is ignored.`]);
    });

    it('doesn\'t warn about a value whose card arrives with it', async () => {
      updateWrapper((d, set) => modelGroup(d, set, { legend: 'Plan' }, (
        (d.cards as string[]).map(card => <DtChoiceCard key={card} value={card} label={card} />)
      )), { plan: 'starter', cards: ['starter', 'team'] });
      warnSpy.mockClear();

      await host.set({ cards: ['starter', 'team', 'enterprise'], plan: 'enterprise' });
      await nextTick();

      expect(warnings()).toEqual([]);
    });

    describe('When the single-mode value has no card', () => {
      const MISSING = `${WARNING_PREFIX} v-model is "enterprise" but no DtChoiceCard has that value, so no card shows as selected. The group keeps the value.`;

      it('keeps the value and warns, naming it', async () => {
        updateWrapper((d, set) => modelGroup(d, set), { plan: 'enterprise' });
        await nextTick();

        expect(warnings()).toEqual([MISSING]);
        expect(checkedStates()).toEqual([false, false, false]);
        expect(emitted).not.toHaveBeenCalled();
      });

      it('warns when the value changes to one with no card', async () => {
        updateWrapper((d, set) => modelGroup(d, set), { plan: 'team' });

        await host.set({ plan: 'enterprise' });

        expect(warnings()).toEqual([MISSING]);
      });
    });

    it('warns when required can\'t be met because every card is disabled', () => {
      updateWrapper((d, set) => modelGroup(d, set, { multiple: true, required: true, legend: 'Plan' }, (
        <>
          <DtChoiceCard value="starter" label="Starter" disabled />
          <DtChoiceCard value="team" label="Team" disabled />
        </>
      ), 'plans'), { plans: [] });

      expect(warnings()).toEqual([`${WARNING_PREFIX} required is set but every card is disabled, so nothing can be chosen and the requirement isn't enforced.`]);
    });

    it('checks cards that arrive after mount', async () => {
      updateWrapper((d, set) => modelGroup(d, set, { legend: 'Plan' }, (
        (d.cards as string[]).map((card, index) => <DtChoiceCard key={index} value={card} label={card} />)
      )), { plan: null, cards: [] });
      warnSpy.mockClear();

      await host.set({ cards: ['starter', 'team', 'starter'] });
      await nextTick();

      expect(warnings()).toEqual([`${WARNING_PREFIX} duplicate value "starter" (values are compared as strings). Give every DtChoiceCard a unique value.`]);
    });

    it('warns once per group, however often it updates', async () => {
      updateWrapper((d, set) => modelGroup(d, set, { legend: d.legend }, (
        <>
          <DtChoiceCard value="starter" label="Starter" />
          <DtChoiceCard value="starter" label="Starter again" />
        </>
      )), { plan: null, legend: 'Plan' });

      for (const legend of ['Plan A', 'Plan B', 'Plan C']) {
        await host.set({ legend });
      }

      expect(warnings().filter(message => message.includes('duplicate value'))).toHaveLength(1);
    });

    it('warns when multiple changes after mount', async () => {
      updateWrapper(d => <DtChoiceCardGroup value={null} multiple={d.multiple} legend="Plan">{PLANS}</DtChoiceCardGroup>, { multiple: false });

      await host.set({ multiple: true });

      expect(warnings()).toContain(`${WARNING_PREFIX} changing multiple after mount is not supported; the v-model type changes under the consumer.`);
    });

    it.each([
      ['controlPosition', { controlPosition: 'middle' }],
      ['layout', { layout: 'diagonal' }],
      ['columns', { layout: 'grid', columns: 0 }],
      ['columns', { layout: 'grid', columns: 1.5 }],
      ['gap', { gap: '250' }],
      ['itemMinInlineSize', { itemMinInlineSize: 'wide' }],
      ['maxSelected', { multiple: true, maxSelected: 0 }],
      ['messages', { messages: [{ message: 'x', type: 'bogus' }] }],
    ] as [string, Record<string, unknown>][])('warns when %s is invalid', (propName, props) => {
      render(<DtChoiceCardGroup value={props.multiple ? [] : null} legend="Plan" {...(props as object)}>{PLANS}</DtChoiceCardGroup>);

      expect(warnings()).toContain(`${WARNING_PREFIX} Invalid prop: custom validator check failed for prop "${propName}".`);
    });

    it('warns nothing for valid values of the validated props', () => {
      render(
        <DtChoiceCardGroup
          value={[]}
          multiple
          legend="Plan"
          controlPosition="end"
          layout="grid"
          columns={3}
          gap="50"
          itemMinInlineSize="300"
          maxSelected={2}
          messages={['Fine', { message: 'Careful', type: 'warning' }]}
        >
          {PLANS}
        </DtChoiceCardGroup>,
      );

      expect(warnings().filter(message => message.includes('Invalid prop'))).toEqual([]);
    });
  });

  describe('Reset and ref edge cases', () => {
    it('leaves the previous card\'s details fields out of the form when a reset emits the baseline', async () => {
      const seen: unknown[] = [];
      updateWrapper((d, set) => inForm(
        <DtChoiceCardGroup
          value={d.plan}
          onValueChange={value => {
            seen.push(new FormData(document.querySelector('[data-qa="form"]') as HTMLFormElement).getAll('seats'));
            set({ plan: value });
          }}
          name="plan"
          legend="Choose a plan"
        >
          <DtChoiceCard value="starter" label="Starter" details={<input name="seats" defaultValue="5" />} />
          <DtChoiceCard value="team" label="Team" />
        </DtChoiceCardGroup>,
      ), { plan: 'team' });
      await click(inputs()[0]);
      seen.length = 0;

      act(() => { form().reset(); });
      await settle();

      expect(seen).toEqual([[]]);
    });

    it('does not report a reset after the group has unmounted', async () => {
      const onValueChange = vi.fn();
      const { unmount } = render(inForm(
        <DtChoiceCardGroup defaultValue="team" onValueChange={onValueChange} name="plan" legend="Plan">{PLANS}</DtChoiceCardGroup>,
      ));
      await click(inputs()[0]);
      onValueChange.mockClear();

      act(() => { form().reset(); });
      unmount();
      await settle();

      expect(onValueChange).not.toHaveBeenCalled();
    });

    it('applies the latest required in the second reset pass', async () => {
      vi.useFakeTimers();
      try {
        // Required and empty: the first card carries the requirement. The reset's report turns `required` off; the
        // pass after it must read that, not the `required` of the render that scheduled it.
        updateWrapper((d, set) => inForm(modelGroup(d, set, {
          multiple: true, required: d.required, name: 'plans', legend: 'Plans',
          onValueChange: () => { set({ required: false }); },
        }, PLANS, 'plans')), { plans: [], required: true });
        expect(inputs()[0].validationMessage).not.toBe('');

        act(() => { form().reset(); });
        act(() => { vi.advanceTimersToNextTimer(); });
        act(() => { vi.advanceTimersToNextTimer(); });

        expect(inputs()[0].validationMessage).toBe('');
      } finally {
        vi.useRealTimers();
      }
    });

    it('returns the cleanup of a callback ref on the group', () => {
      const cleanup = vi.fn();
      const refCalls: unknown[] = [];
      const { unmount } = render(
        <DtChoiceCardGroup value={null} legend="Plan" ref={node => { refCalls.push(node); return cleanup; }}>{PLANS}</DtChoiceCardGroup>,
      );

      unmount();

      expect(cleanup).toHaveBeenCalledTimes(1);
      expect(refCalls.filter(node => node === null)).toEqual([]);
    });

    it('returns the cleanup of a callback ref on a card\'s input', () => {
      const cleanup = vi.fn();
      const { unmount } = render(
        <DtChoiceCardGroup value={null} legend="Plan">
          <DtChoiceCard value="a" label="A" ref={() => cleanup} />
          <DtChoiceCard value="b" label="B" />
        </DtChoiceCardGroup>,
      );

      unmount();

      expect(cleanup).toHaveBeenCalledTimes(1);
    });

    it('clears the selection when `value` goes from omitted to null', () => {
      const { rerender } = render(<DtChoiceCardGroup defaultValue="team" legend="Plan">{PLANS}</DtChoiceCardGroup>);
      expect(checkedStates()).toEqual([false, true, false]);

      rerender(<DtChoiceCardGroup value={null} legend="Plan">{PLANS}</DtChoiceCardGroup>);

      expect(checkedStates()).toEqual([false, false, false]);
    });

    it('clears the selection when `value` is removed', () => {
      const { rerender } = render(<DtChoiceCardGroup value="team" legend="Plan">{PLANS}</DtChoiceCardGroup>);
      expect(checkedStates()).toEqual([false, true, false]);

      rerender(<DtChoiceCardGroup legend="Plan">{PLANS}</DtChoiceCardGroup>);
      expect(checkedStates()).toEqual([false, false, false]);

      rerender(<DtChoiceCardGroup value="business" legend="Plan">{PLANS}</DtChoiceCardGroup>);
      expect(checkedStates()).toEqual([false, false, true]);
    });

    it('clears a local selection when `value` comes back as null after being removed', () => {
      const { rerender } = render(<DtChoiceCardGroup value={null} legend="Plan">{PLANS}</DtChoiceCardGroup>);
      rerender(<DtChoiceCardGroup legend="Plan">{PLANS}</DtChoiceCardGroup>);

      click(inputs()[1]);
      expect(checkedStates()).toEqual([false, true, false]);

      rerender(<DtChoiceCardGroup value={null} legend="Plan">{PLANS}</DtChoiceCardGroup>);
      expect(checkedStates()).toEqual([false, false, false]);
    });

    it('clears the group\'s own ref when it detaches, with or without a consumer cleanup', () => {
      const objectRef = { current: null as HTMLFieldSetElement | null };
      const { rerender, unmount } = render(<DtChoiceCardGroup value={null} legend="Plan" ref={objectRef}>{PLANS}</DtChoiceCardGroup>);
      expect(objectRef.current?.tagName).toBe('FIELDSET');

      const refCalls: unknown[] = [];
      rerender(<DtChoiceCardGroup value={null} legend="Plan" ref={node => { refCalls.push(node); }}>{PLANS}</DtChoiceCardGroup>);
      expect(objectRef.current).toBeNull();
      unmount();

      expect(refCalls.at(-1)).toBeNull();
    });

    it('refuses a selection past maxSelected in the group itself', () => {
      let select: (value: string, checked: boolean) => void = () => {};
      function Probe () {
        select = useChoiceCardGroupContext()!.select;
        return null;
      }
      const onValueChange = vi.fn();
      render(
        <DtChoiceCardGroup value={['starter']} multiple maxSelected={1} onValueChange={onValueChange} legend="Plans">
          {PLANS}
          <Probe />
        </DtChoiceCardGroup>,
      );

      act(() => { select('team', true); });

      expect(onValueChange).not.toHaveBeenCalled();
      expect(checkedStates()).toEqual([true, false, false]);
    });
  });
});

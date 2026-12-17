import { useEffect, useRef, useState, type ReactNode } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import type { MockInstance } from 'vitest';
import { DtChoiceCard, DtChoiceCardGroup, type DtChoiceCardGroupProps } from '.';

const WARNING_PREFIX = '[Dialtone] DtChoiceCard:';

// The host's data is whatever a test puts in it, as Vue's `data`: each view reads it as the type it needs.
type Data = Record<string, ReturnType<typeof JSON.parse>>;

describe('DtChoiceCard Tests', () => {
  let warnSpy: MockInstance<typeof console.warn>;
  let host: { data: Data; set: (patch: Data) => Promise<void> };

  // A card needs its group, so tests render one inside a host whose state owns the model, the way an app does.
  // `view` gets the host's data and a setter for it, as Vue's `data` and `wrapper.vm.x = …`.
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
    render(<Host />);
    host = {
      get data () { return current; },
      set: patch => act(async () => { setData(patch); }),
    };
  };

  /** A group whose value the host owns, as `v-model="plan"`. */
  const modelGroup = (
    data: Data,
    set: (patch: Data) => void,
    props: Partial<DtChoiceCardGroupProps>,
    children: ReactNode,
    field = 'plan',
  ) => (
    <DtChoiceCardGroup
      value={data[field]}
      onValueChange={value => set({ [field]: value })}
      legend="Choose a plan"
      {...props}
    >
      {children}
    </DtChoiceCardGroup>
  );

  const nextTick = () => act(async () => {});
  const card = (index: number) => screen.getAllByTestId('dt-choice-card')[index];
  const input = (index: number) => within(card(index)).getByTestId('dt-choice-card-input') as HTMLInputElement;
  const describedBy = (index: number) => input(index).getAttribute('aria-describedby')?.split(' ') ?? [];
  const cardPart = (index: number, part: string) => within(card(index)).getByTestId(`dt-choice-card-${part}`);
  const queryCardPart = (index: number, part: string) => within(card(index)).queryByTestId(`dt-choice-card-${part}`);
  const warnings = () => warnSpy.mock.calls.map(([message]) => message);
  const click = (element: Element) => act(() => { fireEvent.click(element); });

  beforeEach(() => {
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Presentation Tests', () => {
    it('renders a slot that appears after mount', async () => {
      updateWrapper((d, set) => modelGroup(d, set, {}, (
        <>
          <DtChoiceCard
            value="starter"
            label="Starter"
            start={d.withIcon ? <span data-qa="icon">*</span> : undefined}
          />
          <DtChoiceCard value="team" label="Team" />
        </>
      )), { plan: null, withIcon: false });

      await host.set({ withIcon: true });
      await nextTick();

      expect(within(card(0)).getByTestId('icon')).toBeInTheDocument();
      expect(screen.getByTestId('dt-choice-card-group')).toHaveAttribute('data-has-start', '');
    });

    it('checks a scoped slot with its real slot props', async () => {
      updateWrapper((d, set) => modelGroup(d, set, {}, (
        <>
          <DtChoiceCard
            value="starter"
            label="Starter"
            end={({ checked }) => checked ? <span data-qa="selected-note">Selected</span> : null}
          />
          <DtChoiceCard value="team" label="Team" />
        </>
      )), { plan: null });

      expect(queryCardPart(0, 'end')).not.toBeInTheDocument();
      await click(input(0));
      await nextTick();

      expect(within(card(0)).getByTestId('selected-note')).toBeInTheDocument();
    });

    it('renders details only while the card is selected', async () => {
      updateWrapper((d, set) => modelGroup(d, set, {}, (
        <>
          <DtChoiceCard value="starter" label="Starter" />
          <DtChoiceCard value="team" label="Team" details={<span data-qa="seats">Seats</span>} />
        </>
      )), { plan: 'starter' });
      expect(screen.queryByTestId('seats')).not.toBeInTheDocument();

      await click(input(1));
      await nextTick();

      expect(within(card(1)).getByTestId('seats')).toBeInTheDocument();
    });

    it('passes labelId, checked and disabled to the end and details slots', () => {
      updateWrapper((d, set) => modelGroup(d, set, {}, (
        <>
          <DtChoiceCard value="starter" label="Starter" />
          <DtChoiceCard
            value="team"
            label="Team"
            end={props => <span data-qa="end-props">{JSON.stringify(props)}</span>}
            details={props => <span data-qa="details-props">{JSON.stringify(props)}</span>}
          />
        </>
      )), { plan: 'team' });

      const labelId = cardPart(1, 'label').getAttribute('id');
      const expected = { labelId, checked: true, disabled: false };
      expect(JSON.parse(within(card(1)).getByTestId('end-props').textContent ?? '')).toEqual(expected);
      expect(JSON.parse(within(card(1)).getByTestId('details-props').textContent ?? '')).toEqual(expected);
    });

    it('hides the native input behind a controlIndicator, which gets checked, disabled, blocked and multiple', () => {
      updateWrapper((d, set) => modelGroup(d, set, {}, (
        <>
          <DtChoiceCard
            value="starter"
            label="Starter"
            controlIndicator={props => <span data-qa="indicator-props">{JSON.stringify(props)}</span>}
          />
          <DtChoiceCard value="team" label="Team" />
        </>
      )), { plan: 'starter' });

      const indicator = cardPart(0, 'control-indicator');
      expect(indicator).toHaveAttribute('aria-hidden', 'true');
      expect(JSON.parse(indicator.textContent ?? '')).toEqual({ checked: true, disabled: false, blocked: false, multiple: false });
      expect(input(0).classList).toContain('d-choice-card__input--hidden');
    });

    describe('When maxSelected is reached', () => {
      beforeEach(() => {
        updateWrapper((d, set) => modelGroup(d, set, { multiple: true, maxSelected: 1, legend: 'Choose plans' }, (
          <>
            <DtChoiceCard value="starter" label="Starter" />
            <DtChoiceCard
              value="team"
              label="Team"
              description="Shared inboxes."
              blockEnd="Up to 20 seats"
              controlIndicator={props => <span>{JSON.stringify(props)}</span>}
            />
          </>
        ), 'plans'), { plans: ['starter'] });
      });

      it('shows a blocked card\'s text in the disabled tone, as on a disabled card', () => {
        const tones = ['label', 'description', 'block-end']
          .map(part => cardPart(1, part))
          .map(part => (part.classList.contains('d-text') ? part : part.querySelector('.d-text'))!.classList
            .contains('d-text--tone-disabled'));
        expect(tones).toEqual([true, true, true]);
      });

      it('tells the controlIndicator the card is blocked', () => {
        expect(JSON.parse(cardPart(1, 'control-indicator').textContent ?? ''))
          .toEqual({ checked: false, disabled: false, blocked: true, multiple: true });
      });
    });
  });

  describe('Accessibility Tests', () => {
    it('names the input with the title alone', () => {
      updateWrapper((d, set) => modelGroup(d, set, {}, (
        <>
          <DtChoiceCard value="starter" label="Starter" description="For one person." />
          <DtChoiceCard value="team" label="Team" />
        </>
      )), { plan: null });

      const label = cardPart(0, 'label');
      expect(label).toHaveAttribute('for', input(0).getAttribute('id'));
      expect(label.textContent).toBe('Starter');
    });

    it('describes the input with the description, then labelEnd, blockEnd, end, then the group\'s messages', async () => {
      updateWrapper((d, set) => modelGroup(d, set, { messages: [{ message: 'Choose a plan', type: 'critical' }] }, (
        <>
          <DtChoiceCard
            value="team"
            label="Team"
            description="Billed monthly."
            labelEnd="Recommended"
            blockEnd="Up to 20 seats"
            end={<span>$12</span>}
          />
          <DtChoiceCard value="business" label="Business" />
        </>
      )), { plan: null });
      // The card checks what end holds once it's in the DOM.
      await nextTick();

      const id = (testId: string) => screen.getByTestId(testId).getAttribute('id');
      expect(input(0).getAttribute('aria-describedby')?.split(' ')).toEqual([
        id('dt-choice-card-description'),
        id('dt-choice-card-label-end'),
        id('dt-choice-card-block-end'),
        id('dt-choice-card-end'),
        id('dt-choice-card-group-messages'),
      ]);
    });

    it('leaves end out of the description when it holds an action, alone or beside a value', async () => {
      updateWrapper((d, set) => modelGroup(d, set, {}, (
        <>
          <DtChoiceCard
            value="starter"
            label="Starter"
            description="For one person."
            end={({ labelId }) => <button type="button" aria-describedby={labelId}>Preview</button>}
          />
          <DtChoiceCard
            value="team"
            label="Team"
            description="Shared inboxes."
            end={({ labelId }) => <><span>$12</span><a href="#team" aria-describedby={labelId}>Compare</a></>}
          />
          <DtChoiceCard
            value="business"
            label="Business"
            description="Single sign-on."
            end={<details><summary>$20</summary>Billed yearly.</details>}
          />
        </>
      )), { plan: null });

      await nextTick();
      const descriptionId = (index: number) => cardPart(index, 'description').getAttribute('id');
      expect(describedBy(0)).toEqual([descriptionId(0)]);
      expect(describedBy(1)).toEqual([descriptionId(1)]);
      expect(describedBy(2)).toEqual([descriptionId(2)]);
    });

    it('updates the description when end content changes between a value and an action', async () => {
      updateWrapper((d, set) => modelGroup(d, set, {}, (
        <>
          <DtChoiceCard
            value="starter"
            label="Starter"
            end={({ labelId }) => d.editable
              ? <button type="button" aria-describedby={labelId}>Edit</button>
              : <span>$8</span>}
          />
          <DtChoiceCard value="team" label="Team" />
        </>
      )), { plan: null, editable: false });
      await nextTick();
      const endId = cardPart(0, 'end').getAttribute('id');

      expect(describedBy(0)).toEqual([endId]);

      await host.set({ editable: true });
      await nextTick();
      expect(describedBy(0)).toEqual([]);

      await host.set({ editable: false });
      await nextTick();
      expect(describedBy(0)).toEqual([endId]);
    });

    it('describes a scoped end slot from what it renders for the card\'s state', async () => {
      updateWrapper((d, set) => modelGroup(d, set, {}, (
        <>
          <DtChoiceCard
            value="starter"
            label="Starter"
            end={({ checked, labelId }) => checked
              ? <button type="button" aria-describedby={labelId}>Change seats</button>
              : <span>From $8</span>}
          />
          <DtChoiceCard value="team" label="Team" />
        </>
      )), { plan: null });
      await nextTick();
      const endId = cardPart(0, 'end').getAttribute('id');

      expect(describedBy(0)).toEqual([endId]);

      await click(input(0));
      await nextTick();
      await nextTick();
      expect(describedBy(0)).toEqual([]);
    });

    it('names its details region after the option, as a group', () => {
      updateWrapper((d, set) => modelGroup(d, set, {}, (
        <>
          <DtChoiceCard value="starter" label="Starter" details={<input aria-label="Seats" />} />
          <DtChoiceCard value="team" label="Team" />
        </>
      )), { plan: 'starter' });

      const details = cardPart(0, 'details');
      expect(details).toHaveAttribute('role', 'group');
      expect(details).toHaveAttribute('aria-labelledby', cardPart(0, 'label').getAttribute('id'));
    });

    // jsdom has no Tab key, but Tab follows the DOM order checked here.
    it('puts any end action, then its details, next in the Tab order after the input', async () => {
      updateWrapper((d, set) => modelGroup(d, set, {}, (
        <>
          <DtChoiceCard
            value="starter"
            label="Starter"
            end={<button type="button" data-qa="end-action">Preview</button>}
            details={<input data-qa="details-field" />}
          />
          <DtChoiceCard value="team" label="Team" />
        </>
      )), { plan: null });

      await click(input(0));
      await nextTick();

      const order = [...card(0).querySelectorAll<HTMLElement>('input, button')].map(element => element.dataset.qa);
      expect(order).toEqual(['dt-choice-card-input', 'end-action', 'details-field']);
    });

    describe('When details disappear while focus is inside them', () => {
      const detailsCards = (
        <>
          <DtChoiceCard value="starter" label="Starter" details={<input data-qa="starter-field" />} />
          <DtChoiceCard value="team" label="Team" details={<input data-qa="team-field" />} />
        </>
      );

      it('moves focus to the newly checked radio in single mode', async () => {
        updateWrapper((d, set) => modelGroup(d, set, {}, detailsCards), { plan: 'starter' });
        screen.getByTestId('starter-field').focus();

        await host.set({ plan: 'team' });
        await nextTick();

        expect(document.activeElement).toBe(input(1));
      });

      it('leaves focus where the page moved it when the details close', async () => {
        function Page () {
          const [plan, setPlan] = useState('starter');
          const next = useRef<HTMLButtonElement>(null);
          useEffect(() => {
            // The page moves focus itself once the selection changes.
            if (plan === 'team') next.current?.focus();
          }, [plan]);
          host = { data: { plan }, set: async patch => { await act(async () => { setPlan(patch.plan as string); }); } };
          return (
            <div>
              <DtChoiceCardGroup value={plan} onValueChange={value => setPlan(value as string)} legend="Choose a plan">
                {detailsCards}
              </DtChoiceCardGroup>
              <button ref={next} data-qa="next">Next</button>
            </div>
          );
        }
        render(<Page />);
        screen.getByTestId('starter-field').focus();

        await host.set({ plan: 'team' });
        await nextTick();
        await nextTick();
        await nextTick();

        expect(document.activeElement).toBe(screen.getByTestId('next'));
      });

      it('moves focus to an enabled radio when the newly checked one is disabled', async () => {
        updateWrapper((d, set) => modelGroup(d, set, {}, (
          <>
            <DtChoiceCard value="starter" label="Starter" details={<input data-qa="starter-field" />} />
            <DtChoiceCard value="team" label="Team" />
            <DtChoiceCard value="business" label="Business" disabled />
          </>
        )), { plan: 'starter' });
        screen.getByTestId('starter-field').focus();

        await host.set({ plan: 'business' });
        await nextTick();

        expect(document.activeElement).toBe(input(0));
      });

      it('moves focus to the checked radio when the focused card is removed', async () => {
        updateWrapper((d, set) => modelGroup(d, set, {}, (
          <>
            {d.withStarter && <DtChoiceCard value="starter" label="Starter" details={<input data-qa="starter-field" />} />}
            <DtChoiceCard value="team" label="Team" />
            <DtChoiceCard value="business" label="Business" />
          </>
        )), { plan: 'starter', withStarter: true });
        screen.getByTestId('starter-field').focus();

        await host.set({ plan: 'team', withStarter: false });
        await nextTick();

        expect(document.activeElement).toBe(input(0));
        expect(input(0).getAttribute('value')).toBe('team');
      });

      it('leaves focus where the page moved it when the focused card is removed', async () => {
        function Page () {
          const [state, setState] = useState({ plan: 'starter', withStarter: true });
          const next = useRef<HTMLButtonElement>(null);
          useEffect(() => {
            // The page moves focus itself once the card is gone.
            if (!state.withStarter) next.current?.focus();
          }, [state.withStarter]);
          host = {
            data: state,
            set: async patch => {
              await act(async () => { setState(previous => ({ ...previous, ...patch })); });
            },
          };
          return (
            <div>
              <DtChoiceCardGroup value={state.plan} onValueChange={value => setState(previous => ({ ...previous, plan: value as string }))} legend="Choose a plan">
                {state.withStarter && <DtChoiceCard value="starter" label="Starter" details={<input data-qa="starter-field" />} />}
                <DtChoiceCard value="team" label="Team" />
              </DtChoiceCardGroup>
              <button ref={next} data-qa="next">Next</button>
            </div>
          );
        }
        render(<Page />);
        screen.getByTestId('starter-field').focus();

        await host.set({ plan: 'team', withStarter: false });
        await nextTick();
        await nextTick();
        await nextTick();

        expect(document.activeElement).toBe(screen.getByTestId('next'));
      });

      it('moves focus to the closing card\'s own checkbox in multiple mode', async () => {
        updateWrapper((d, set) => modelGroup(d, set, { multiple: true }, detailsCards), { plan: ['starter', 'team'] });
        screen.getByTestId('team-field').focus();

        await host.set({ plan: ['starter'] });
        await nextTick();

        expect(document.activeElement).toBe(input(1));
      });

      it('makes the closing region inert and its fields disabled while it animates', async () => {
        updateWrapper((d, set) => modelGroup(d, set, {}, detailsCards), { plan: 'starter' });

        await host.set({ plan: 'team' });
        await nextTick();
        const closing = cardPart(0, 'details') as HTMLElement & { inert: boolean };

        // Disabled through the region's fieldset, which leaves the field's own disabled state alone.
        expect([closing.inert, screen.getByTestId('starter-field').matches(':disabled')]).toEqual([true, true]);
      });
    });

    it('keeps the input first in the DOM with the control at the end', () => {
      updateWrapper((d, set) => modelGroup(d, set, { controlPosition: 'end' }, (
        <>
          <DtChoiceCard
            value="starter"
            label="Starter"
            end={<button type="button" aria-label="Preview Starter">Preview</button>}
          />
          <DtChoiceCard value="team" label="Team" />
        </>
      )), { plan: null });

      const focusable = [...card(0).querySelectorAll('input, button')].map(element => element.tagName);
      expect(focusable).toEqual(['INPUT', 'BUTTON']);
    });

    it('marks every input invalid when the group has a critical message', () => {
      updateWrapper((d, set) => modelGroup(d, set, { messages: [{ message: 'Choose a plan', type: 'critical' }] }, (
        <>
          <DtChoiceCard value="starter" label="Starter" />
          <DtChoiceCard value="team" label="Team" />
        </>
      )), { plan: null });

      expect([input(0).getAttribute('aria-invalid'), input(1).getAttribute('aria-invalid')]).toEqual(['true', 'true']);
    });
  });

  describe('Interactivity Tests', () => {
    it('keeps an end action usable on a disabled card', () => {
      updateWrapper((d, set) => modelGroup(d, set, {}, (
        <>
          <DtChoiceCard
            value="starter"
            label="Starter"
            disabled
            end={({ labelId }) => <button type="button" data-qa="connect" aria-describedby={labelId}>Connect</button>}
          />
          <DtChoiceCard value="team" label="Team" />
        </>
      )), { plan: null });

      expect([input(0).disabled, screen.getByTestId('connect').matches(':disabled')]).toEqual([true, false]);
    });
  });

  describe('Extendability Tests', () => {
    // As on DtRadio: attributes and listeners go to the input, class and style to the card.
    it('passes attributes to the input, and class and style to the card', () => {
      updateWrapper((d, set) => modelGroup(d, set, {}, (
        <>
          <DtChoiceCard value="starter" label="Starter" data-test="starter" className="extra" style={{ order: 1 }} />
          <DtChoiceCard value="team" label="Team" />
        </>
      )), { plan: null });

      expect(input(0)).toHaveAttribute('data-test', 'starter');
      expect(card(0)).not.toHaveAttribute('data-test');
      expect(card(0).classList).toContain('extra');
      expect(card(0)).toHaveAttribute('style', 'order: 1;');
    });

    it('lets a consumer data-qa through and adds a consumer aria-describedby to its own', () => {
      updateWrapper((d, set) => (
        <>
          {modelGroup(d, set, {}, (
            <>
              <DtChoiceCard
                value="starter"
                label="Starter"
                description="For one person."
                data-qa="plan-starter"
                aria-describedby="seat-note"
              />
              <DtChoiceCard value="team" label="Team" />
            </>
          ))}
          <p id="seat-note">Seats are billed monthly.</p>
        </>
      ), { plan: null });

      const starter = screen.getByTestId('plan-starter');
      const descriptionId = cardPart(0, 'description').getAttribute('id');
      expect(starter.tagName).toBe('INPUT');
      expect(starter.getAttribute('aria-describedby')?.split(' ')).toEqual([descriptionId, 'seat-note']);
    });

    it('keeps the label on a custom input id, and the group in charge of name and type', () => {
      updateWrapper((d, set) => modelGroup(d, set, { name: 'plan' }, (
        <>
          <DtChoiceCard id="starter-plan" name="other" type="checkbox" value="starter" label="Starter" />
          <DtChoiceCard value="team" label="Team" />
        </>
      )), { plan: null });

      expect(input(0)).toHaveAttribute('id', 'starter-plan');
      expect(cardPart(0, 'label')).toHaveAttribute('for', 'starter-plan');
      expect([input(0).getAttribute('name'), input(0).getAttribute('type')]).toEqual(['plan', 'radio']);
    });
  });

  describe('Validation Tests', () => {
    it('warns when a selected card becomes disabled', async () => {
      updateWrapper((d, set) => modelGroup(d, set, {}, (
        <>
          <DtChoiceCard value="starter" label="Starter" disabled={d.locked as boolean} />
          <DtChoiceCard value="team" label="Team" />
        </>
      )), { plan: 'starter', locked: false });

      await host.set({ locked: true });

      expect(warnings()).toEqual([`${WARNING_PREFIX} "Starter" is selected and became disabled. It stays in v-model but a disabled input isn't submitted with the form.`]);
    });

    it('doesn\'t warn when the whole group is disabled with a card selected', async () => {
      updateWrapper((d, set) => modelGroup(d, set, { disabled: d.saving }, (
        <>
          <DtChoiceCard value="starter" label="Starter" />
          <DtChoiceCard value="team" label="Team" />
        </>
      )), { plan: 'starter', saving: false });

      await host.set({ saving: true });

      expect(warnings()).toEqual([]);
    });

    it('warns when used outside a group', () => {
      render(<DtChoiceCard value="starter" label="Starter" />);

      expect(warnings()).toEqual([`${WARNING_PREFIX} use DtChoiceCard inside DtChoiceCardGroup; it needs the group's name, mode and value.`]);
    });

    it.each([
      ['a link in the description',
        { description: <a href="#terms">Terms</a> },
        'links, buttons and fields inside .d-choice-card__description sit under the card\'s click target. Move them to the end or details slot.'],
      ['focusable content in the controlIndicator',
        { controlIndicator: <button type="button">x</button> },
        'the controlIndicator slot has focusable content. It is hidden decoration; the native input is the control. Remove links, buttons, inputs and tabindex from it.'],
      ['an end action that doesn\'t name its option',
        { end: <button type="button">Preview</button> },
        'an action in the end slot of "Starter" doesn\'t name the option. Use the labelId slot prop (aria-describedby) or include the label text.'],
    ])('warns about %s', (_, slot, message) => {
      updateWrapper((d, set) => modelGroup(d, set, {}, (
        <>
          <DtChoiceCard value="starter" label="Starter" {...slot} />
          <DtChoiceCard value="team" label="Team" />
        </>
      )), { plan: null });

      expect(warnings()).toEqual([`${WARNING_PREFIX} ${message}`]);
    });
  });
});

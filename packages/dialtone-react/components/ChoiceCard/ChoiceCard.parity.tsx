import { Children, isValidElement, type ComponentProps, type ReactElement, type ReactNode } from 'react';
import type { ParityMap } from '../../parity/types';
import { DtChoiceCard } from './ChoiceCard';
import { DtChoiceCardGroup } from './ChoiceCardGroup';

type Props = Record<string, unknown> & { children?: ReactNode; 'data-qa'?: string; className?: string };

const asElement = (node: ReactNode): ReactElement<Props> | null => isValidElement<Props>(node) ? node : null;

// The first element in `node` (depth first, in document order) whose data-qa is `qa`.
function findByQa (node: ReactNode, qa: string): ReactElement<Props> | null {
  for (const child of Children.toArray(node)) {
    const element = asElement(child);
    if (!element) continue;
    if (element.props['data-qa'] === qa) return element;
    const inner = findByQa(element.props.children, qa);
    if (inner) return inner;
  }
  return null;
}

function findByClass (node: ReactNode, className: string): ReactElement<Props> | null {
  for (const child of Children.toArray(node)) {
    const element = asElement(child);
    if (!element) continue;
    if (String(element.props.className ?? '').split(' ').includes(className)) return element;
    const inner = findByClass(element.props.children, className);
    if (inner) return inner;
  }
  return null;
}

const contentOf =(node: ReactNode, qa: string): ReactNode => findByQa(node, qa)?.props.children;

// Vue's goldens hold the cards as the HTML Vue rendered, so React gets them as static elements and no DtChoiceCard
// would register with the group. This rebuilds a live DtChoiceCard from each card's static slot HTML: the group then
// renders its own cards, as it does for a consumer, and the DOM compared is the port's.
function liveCards (children: ReactNode): { cards: ReactNode[]; name: string | undefined } {
  let name: string | undefined;
  const cards = Children.toArray(children).map((child, index) => {
    const card = asElement(child);
    if (!card || card.props['data-qa'] !== 'dt-choice-card') return child;
    const input = findByQa(card, 'dt-choice-card-input');
    name ??= input?.props.name as string | undefined;
    // The label slot is the DtText's content, and the description's, as rendered.
    const labelText = findByQa(contentOf(card, 'dt-choice-card-label'), 'dt-text');
    // The details slot is what follows the hidden legend in the details region's fieldset.
    const detailsFieldset = findByClass(findByQa(card, 'dt-choice-card-details'), 'd-choice-card__details-content');
    const detailsBody = detailsFieldset
      ? Children.toArray(detailsFieldset.props.children).filter(node => asElement(node)?.type !== 'legend')
      : undefined;
    return (
      <DtChoiceCard
        key={index}
        // The HTML parser turns an input's value attribute into `defaultValue`.
        value={(input?.props.value ?? input?.props.defaultValue) as string}
        disabled={Boolean(input?.props.disabled)}
        description={contentOf(card, 'dt-choice-card-description')}
        start={contentOf(card, 'dt-choice-card-start')}
        labelEnd={contentOf(card, 'dt-choice-card-label-end')}
        blockStart={contentOf(card, 'dt-choice-card-block-start')}
        blockEnd={contentOf(card, 'dt-choice-card-block-end')}
        end={contentOf(card, 'dt-choice-card-end')}
        details={detailsBody}
        controlIndicator={contentOf(card, 'dt-choice-card-control-indicator')}
      >
        {labelText ? labelText.props.children : contentOf(card, 'dt-choice-card-label')}
      </DtChoiceCard>
    );
  });
  return { cards, name };
}

// The group takes the `name` the static inputs carry: normalize.mjs doesn't canonicalize generated names.
function DtChoiceCardGroupWithCards ({ children, name, ...props }: ComponentProps<typeof DtChoiceCardGroup>) {
  const live = liveCards(children);
  return <DtChoiceCardGroup {...props} name={name ?? live.name}>{live.cards}</DtChoiceCardGroup>;
}

// The unit's presets are the group's. v-model → `value` / `onValueChange` (conventions › Vue → React);
// `before-change` → `onBeforeChange`; the legend and description slots are the props of the same names.
export default {
  component: DtChoiceCardGroupWithCards,
  props: {
    modelValue: 'value',
    'onUpdate:modelValue': 'onValueChange',
    'onBefore-change': 'onBeforeChange',
  },
} satisfies ParityMap;

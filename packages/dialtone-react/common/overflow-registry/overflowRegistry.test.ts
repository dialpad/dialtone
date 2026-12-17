import { createOverflowRegistry, type OverflowRegistryItem } from './overflowRegistry';

// dialtone-vue has no test file of its own for this module: its behaviour is covered through DtTabGroup's registry
// tests (TabGroupRegistry.test.tsx). These test the factory directly.
describe('createOverflowRegistry', () => {
  let container: HTMLElement;
  let registry: ReturnType<typeof createOverflowRegistry<OverflowRegistryItem>>;

  const mount = (tag = 'div') => {
    const el = document.createElement(tag);
    container.appendChild(el);
    return { el } satisfies OverflowRegistryItem;
  };

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    registry = createOverflowRegistry();
  });

  afterEach(() => {
    container.remove();
  });

  it('keeps each item once, even when it registers again (StrictMode mounts an effect twice)', () => {
    const item = mount();

    registry.register(item);
    registry.register(item);

    expect(registry.all()).toEqual([item]);
  });

  it('reads the items in DOM order, whatever order they registered in', () => {
    const first = mount();
    const second = mount();
    const third = mount();

    registry.register(third);
    registry.register(first);
    registry.register(second);

    expect(registry.items(container)).toEqual([first, second, third]);
  });

  it('reads only the items inside the container that pass the check', () => {
    const inside = mount('button');
    const other = mount('span');
    const outside = { el: document.body.appendChild(document.createElement('button')) };
    [inside, other, outside].forEach(item => registry.register(item));

    const found = registry.items(container, el => el.tagName === 'BUTTON');

    expect(found).toEqual([inside]);
    outside.el.remove();
  });

  it('leaves out an item with no element yet', () => {
    const pending: OverflowRegistryItem = { el: null };
    const mounted = mount();
    registry.register(pending);
    registry.register(mounted);

    expect(registry.items(container)).toEqual([mounted]);
  });

  it('unregisters an item whose element is gone', () => {
    const item = mount();
    registry.register(item);
    item.el.remove();

    expect([registry.unregister(item), registry.all()]).toEqual([true, []]);
  });

  it('keeps an item whose element is still in the document, as when it leaves through a transition', () => {
    const item = mount();
    registry.register(item);

    expect([registry.unregister(item), registry.items(container)]).toEqual([false, [item]]);
  });

  it('drops a leaving item once its element is gone', () => {
    const item = mount();
    registry.register(item);
    registry.unregister(item);
    item.el.remove();

    expect(registry.items(container)).toEqual([]);
  });

  it('keeps a leaving item that registers again', () => {
    const item = mount();
    registry.register(item);
    registry.unregister(item);
    registry.register(item);
    item.el.remove();

    expect(registry.all()).toEqual([item]);
  });
});

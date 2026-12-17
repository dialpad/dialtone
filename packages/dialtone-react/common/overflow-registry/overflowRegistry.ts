// Internal to the overflow core (DtTabGroup's and DtSegmentedControl's overflow="menu"): the items of a group that can
// overflow, registered through context and read in DOM order. A DOM query alone can't tell the group's own items from
// anything else rendered in its children.

/**
 * What registers: a stable record per item, whose `el` is the item's root element (Vue's `$el`). The record holds the
 * item's latest props, so the group reads them when it needs them.
 */
export interface OverflowRegistryItem {
  el: Element | null;
}

export interface OverflowRegistry<T extends OverflowRegistryItem> {
  register: (item: T) => void;
  /** Whether the item left now; false while it's leaving through a transition. */
  unregister: (item: T) => boolean;
  /** Every registered item, in the order they registered, including one that's leaving. */
  all: () => T[];
  /**
   * The registered items whose root element is inside the container and passes the check, in DOM order.
   */
  items: (container: Element | null | undefined, accepts?: (el: Element) => boolean) => T[];
}

/**
 * The group's side: keeps the records that registered. A plain factory with no hooks, so a group creates it once
 * (in a ref). Not reactive: a parent that re-creates the items on each render would otherwise re-render the group on
 * every registration, and loop. Read the items when they're needed.
 *
 * Each item registers itself once it's mounted, and unregisters after it's unmounted (not before: an item leaving
 * through a transition is still in the group until it ends).
 */
export function createOverflowRegistry<T extends OverflowRegistryItem> (): OverflowRegistry<T> {
  let registered: T[] = [];
  // An unmounted item whose element is still in the document is leaving through a transition. Like a DOM scan, the
  // registry keeps it until its element is gone.
  const leaving = new WeakSet<T>();

  function register (item: T) {
    // StrictMode mounts, unmounts and mounts an effect again: the same record registers twice.
    leaving.delete(item);
    if (!registered.includes(item)) registered.push(item);
  }

  function unregister (item: T): boolean {
    if (item.el?.isConnected) {
      leaving.add(item);
      return false;
    }
    registered = registered.filter(other => other !== item);
    return true;
  }

  function all () {
    return registered;
  }

  function items (container: Element | null | undefined, accepts: (el: Element) => boolean = () => true) {
    registered = registered.filter(item => !leaving.has(item) || item.el?.isConnected);
    return registered
      .filter(item => {
        const el = item.el;
        return el?.nodeType === Node.ELEMENT_NODE && accepts(el) && container?.contains(el);
      })
      .sort((a, b) => ((a.el as Element).compareDocumentPosition(b.el as Element) & Node.DOCUMENT_POSITION_FOLLOWING
        ? -1
        : 1));
  }

  return { register, unregister, all, items };
}

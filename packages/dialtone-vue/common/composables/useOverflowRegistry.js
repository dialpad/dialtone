import { getCurrentInstance, inject, onMounted, onUnmounted } from 'vue';

// Internal to the overflow core (DtTabGroup's overflow="menu"): the items of a group that can overflow, registered
// through provide and inject and read in DOM order. A DOM query alone can't tell the group's own items from anything
// else rendered in its slot.

/**
 * The group's side: keeps the component instances that registered. Not reactive: a parent that re-creates the items
 * on each render would otherwise re-render the group on every registration, and loop. Read the items when they're
 * needed.
 * @returns {{ register: Function, unregister: Function, all: Function, items: Function }}
 */
export function useOverflowRegistry () {
  let registered = [];
  // An unmounted item whose element is still in the document is leaving through a transition. Like a DOM scan, the
  // registry keeps it until its element is gone.
  const leaving = new WeakSet();

  function register (item) {
    registered.push(item);
  }

  /** @returns {boolean} Whether the item left now; false while it's leaving through a transition. */
  function unregister (item) {
    if (item.$el?.isConnected) {
      leaving.add(item);
      return false;
    }
    registered = registered.filter(other => other !== item);
    return true;
  }

  /** Every registered item, in the order they registered, including one that's leaving. */
  function all () {
    return registered;
  }

  /**
   * The registered items whose root element is inside the container and passes the check, in DOM order.
   * @param {Element|null|undefined} container
   * @param {(el: Element) => boolean} [accepts]
   */
  function items (container, accepts = () => true) {
    registered = registered.filter(item => !leaving.has(item) || item.$el?.isConnected);
    return registered
      .filter(item => {
        const el = item.$el;
        return el?.nodeType === Node.ELEMENT_NODE && accepts(el) && Boolean(container?.contains(el));
      })
      .sort((a, b) => (a.$el.compareDocumentPosition(b.$el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  }

  return { register, unregister, all, items };
}

/**
 * The item's side: registers the component with the group that provides `key` once it's mounted, and unregisters it
 * after it's unmounted (not before: an item leaving through a transition is still in the group until it ends).
 * Outside such a group it does nothing.
 * @param {string|symbol} key The registry's injection key: an object with register and unregister.
 */
export function useOverflowItem (key) {
  const registry = inject(key, null);
  const item = getCurrentInstance().proxy;
  onMounted(() => registry?.register(item));
  onUnmounted(() => registry?.unregister(item));
}

// Element -> Map(owner -> class that owner added).
const classOwners = new WeakMap<Element, Map<unknown, string>>();

/** Adds a class to an element on behalf of an owner. Adding again for the same owner does nothing. */
export function addOwnedClass (element: Element, className: string, owner: unknown) {
  let owners = classOwners.get(element);
  if (!owners) {
    owners = new Map();
    classOwners.set(element, owners);
  }
  if (owners.has(owner)) return;
  owners.set(owner, className);
  element.classList.add(className);
}

/** Releases the class an owner added. The class is removed once no remaining owner holds it. */
export function removeOwnedClass (element: Element, owner: unknown) {
  const owners = classOwners.get(element);
  const className = owners?.get(owner);
  if (!owners || !className) return;
  owners.delete(owner);
  if (!owners.size) classOwners.delete(element);
  for (const remainingClassName of owners.values()) {
    if (remainingClassName === className) return;
  }
  element.classList.remove(className);
}

/** Whether any owner holds a class on the element. */
export function hasClassOwners (element: Element): boolean {
  return classOwners.has(element);
}

import { DEFAULT_VALIDATION_MESSAGE_TYPE, VALIDATION_MESSAGE_TYPES, type ValidationMessageType } from './constants';
import { addOwnedClass, hasClassOwners, removeOwnedClass } from './owned_classes';

export interface ValidationMessage {
  message: string;
  type: ValidationMessageType;
}

/** Strings become messages of the default type (critical). */
export function formatMessages (messages?: (string | ValidationMessage)[] | null): ValidationMessage[] {
  if (!messages) return [];
  return messages.map(message => (typeof message === 'string' ? { message, type: DEFAULT_VALIDATION_MESSAGE_TYPE } : message));
}

type Messages = ValidationMessage[] | null | undefined;

/** Highest priority first. */
const PRIORITY = [
  VALIDATION_MESSAGE_TYPES.CRITICAL,
  VALIDATION_MESSAGE_TYPES.WARNING,
  VALIDATION_MESSAGE_TYPES.POSITIVE,
  VALIDATION_MESSAGE_TYPES.INFO,
];

export function hasFormattedMessageOfType (
  formattedMessages: Messages,
  messageType: ValidationMessageType | null | undefined,
): boolean {
  if (!formattedMessages || !messageType) return false;
  return formattedMessages.some(message => message?.type === messageType);
}

/** The highest-priority type present: critical, then warning, positive, info. */
export function getValidationState (formattedMessages: Messages): ValidationMessageType | null {
  if (!formattedMessages) return null;
  for (const type of PRIORITY) {
    if (hasFormattedMessageOfType(formattedMessages, type)) return type;
  }
  return null;
}

/** Only the messages of the highest-priority type, and only those with text. */
export function filterFormattedMessages (formattedMessages: Messages): ValidationMessage[] {
  const validationState = getValidationState(formattedMessages);
  if (!formattedMessages || !validationState) return [];
  return formattedMessages.filter(message => !!message.message && message.type === validationState);
}

const isDtScrollbarInUse = (rootElement: Element) => rootElement.hasAttribute('data-overlayscrollbars');

// Shared by ownerless callers, so a legacy disable/enable pair still acts as one owner.
const LEGACY_SCROLL_LOCK_OWNER = Symbol('legacyScrollLockOwner');

function getRootScrollLockClass (rootElement: Element) {
  return isDtScrollbarInUse(rootElement) ? 'd-scrollbar-disabled' : 'd-of-hidden';
}

/**
 * Disables scrolling on the root element, whether or not dt-scrollbar is in use. Each owner holds its own lock;
 * scrolling stays disabled until every owner has called enableRootScrolling. Ownerless callers share a single owner.
 */
export function disableRootScrolling (
  rootElement: Element = document.documentElement,
  owner: unknown = LEGACY_SCROLL_LOCK_OWNER,
) {
  addOwnedClass(rootElement, getRootScrollLockClass(rootElement), owner);
}

/**
 * Releases the owner's scroll lock on the root element, whether or not dt-scrollbar is in use. The class that owner
 * added is removed only when no other owner still holds it. Ownerless callers share a single owner.
 */
export function enableRootScrolling (
  rootElement: Element = document.documentElement,
  owner: unknown = LEGACY_SCROLL_LOCK_OWNER,
) {
  if (hasClassOwners(rootElement)) {
    removeOwnedClass(rootElement, owner);
  } else if (owner === LEGACY_SCROLL_LOCK_OWNER) {
    // No tracked lock: keep the previous unconditional behavior for ownerless callers.
    rootElement.classList.remove(getRootScrollLockClass(rootElement));
  }
}

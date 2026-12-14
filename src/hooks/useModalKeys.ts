import { useEffect, useRef } from 'react';

/** Open pop ups in the order they opened. Only the top one answers the keyboard. */
const openModals: symbol[] = [];

interface ModalKeyHandlers {
  /** Esc. */
  onClose: () => void;
  /** Enter, when focus is not on a button, link, text area, or an input inside a form. */
  onEnter?: () => void;
}

function enterBelongsToTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === 'TEXTAREA' || tag === 'BUTTON' || tag === 'A') return true;
  // Inside a form the browser already submits on Enter.
  if (tag === 'INPUT' && (target as HTMLInputElement).form) return true;
  return false;
}

/**
 * Esc closes the pop up and Enter runs its main action. A field that handles a key itself (for
 * example a suggestion list) calls preventDefault, and the pop up then leaves that key alone.
 */
export function useModalKeys(isOpen: boolean, handlers: ModalKeyHandlers) {
  const latest = useRef(handlers);
  latest.current = handlers;

  useEffect(() => {
    if (!isOpen) return;
    const token = Symbol('modal');
    openModals.push(token);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (openModals[openModals.length - 1] !== token) return;
      if (event.defaultPrevented || event.isComposing) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        latest.current.onClose();
        return;
      }

      if (
        event.key === 'Enter' &&
        latest.current.onEnter &&
        !event.shiftKey &&
        !event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !enterBelongsToTarget(event.target)
      ) {
        event.preventDefault();
        latest.current.onEnter();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      const index = openModals.indexOf(token);
      if (index >= 0) openModals.splice(index, 1);
    };
  }, [isOpen]);
}

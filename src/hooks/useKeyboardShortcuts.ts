import { useEffect, useRef } from 'react';

export type ShortcutHandlers = {
  onTogglePlay?: () => void;
  onStartComment?: () => void;
  onSeekRelative?: (deltaSec: number) => void;
  onMashupToggle?: () => void;
  onMashupMarkIn?: () => void;
  onMashupMarkOut?: () => void;
};

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

export function useKeyboardShortcuts(handlers: ShortcutHandlers, enabled = true) {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (!enabled) return;

    function onKeyDown(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTypingTarget(e.target)) return;

      const h = handlersRef.current;
      switch (e.key) {
        case ' ':
        case 'Spacebar':
          e.preventDefault();
          h.onTogglePlay?.();
          break;
        case 'c':
        case 'C':
          e.preventDefault();
          h.onStartComment?.();
          break;
        case 'ArrowLeft':
          e.preventDefault();
          h.onSeekRelative?.(e.shiftKey ? -1 : -5);
          break;
        case 'ArrowRight':
          e.preventDefault();
          h.onSeekRelative?.(e.shiftKey ? 1 : 5);
          break;
        case 'm':
        case 'M':
          e.preventDefault();
          h.onMashupToggle?.();
          break;
        case 'i':
        case 'I':
          e.preventDefault();
          h.onMashupMarkIn?.();
          break;
        case 'o':
        case 'O':
          e.preventDefault();
          h.onMashupMarkOut?.();
          break;
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled]);
}

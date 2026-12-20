'use client';

import { useEffect, useRef } from 'react';

/* -------------------------------------------------------------------------- */
/*  Key sequence                                                              */
/* -------------------------------------------------------------------------- */

/**
 * Fires when the visitor types `sequence` outside of a text field. The callback
 * is held in a ref so passing an inline function does not resubscribe the
 * listener on every render.
 */
export function useKeySequence(sequence: string, onMatch: () => void) {
  const handler = useRef(onMatch);
  handler.current = onMatch;

  useEffect(() => {
    let buffer = '';

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if (event.key.length !== 1 || event.metaKey || event.ctrlKey || event.altKey) return;

      buffer = (buffer + event.key.toLowerCase()).slice(-sequence.length);
      if (buffer === sequence) {
        buffer = '';
        handler.current();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sequence]);
}

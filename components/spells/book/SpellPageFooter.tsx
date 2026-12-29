'use client';

import { createContext, type ReactNode, useContext } from 'react';
import { createPortal } from 'react-dom';

/** Undefined: no book around; null: the book page is not mounted yet */
const Slot = createContext<HTMLElement | null | undefined>(undefined);

export const SpellPageFooterSlot = Slot.Provider;

/** What stays at the bottom on every page of the spell; in place without a book around */
export function SpellPageFooter({ children }: { children: ReactNode }) {
    const slot = useContext(Slot);

    if (slot === undefined) return children;

    return slot && createPortal(children, slot);
}

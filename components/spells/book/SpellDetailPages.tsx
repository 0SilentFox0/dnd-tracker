'use client';

import { type ReactNode, useState } from 'react';

import { SpellPageFooterSlot } from './SpellPageFooter';

/** The pages of the picked spell: the text flows through them, the footer stays */
export function SpellDetailPages({
    flowRef,
    columns,
    children,
}: {
    flowRef: (node: HTMLDivElement | null) => void;
    columns: {
        page: number;
        reveal: (target: Element) => void;
    };
    children: ReactNode;
}) {
    const [slot, setSlot] = useState<HTMLDivElement | null>(null);

    return (
        <SpellPageFooterSlot value={slot}>
            <div className="sb-detail spell-book">
                <div
                    className="sb-viewport"
                    onFocus={(e) => columns.reveal(e.target)}
                >
                    <div
                        ref={flowRef}
                        className="sb-flow"
                        style={{ '--sb-page': columns.page } as object}
                    >
                        {children}
                    </div>
                </div>
                <div ref={setSlot} className="sb-footer" />
            </div>
        </SpellPageFooterSlot>
    );
}

'use client';

import { type ReactNode, useState } from 'react';
import { ArrowLeft } from 'lucide-react';

import { SpellPageFooterSlot } from './SpellPageFooter';

import { HudButton } from '@/components/hud';

/** The pages of the picked spell: the text flows through them, the footer stays */
export function SpellDetailPages({
    flowRef,
    columns,
    back,
    children,
}: {
    flowRef: (node: HTMLDivElement | null) => void;
    columns: {
        page: number;
        reveal: (target: Element) => void;
    };
    /** One page only: the only way back to the list */
    back?: { label: string; run: () => void };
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
                <div className="sb-footer">
                    {back && (
                        <HudButton
                            type="button"
                            onClick={back.run}
                            aria-label={back.label}
                            title={back.label}
                            className="sb-back spell-book-border spell-book-accent"
                        >
                            <ArrowLeft aria-hidden className="size-5" />
                        </HudButton>
                    )}
                    <div ref={setSlot} className="sb-footer-slot" />
                </div>
            </div>
        </SpellPageFooterSlot>
    );
}

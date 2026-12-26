'use client';

import { type ReactNode, useMemo, useState } from 'react';

import { FoldedPanels } from './FoldedPanels';
import { HudPanelsContext } from './hud-slot-context';
import { HudSlot } from './HudSlot';

import { HUD_FRAME_PANEL, HudButton } from '@/components/hud';
import { useEscape } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import type { Rect, ResolvedHudOf } from '@/lib/utils/common/hud-layout';
import { isTyping } from '@/lib/utils/common/is-typing';

export function HudGrid<Id extends string>({
    ids,
    placed,
    blocks,
    panels,
    hide,
    children,
}: {
    ids: readonly Id[];
    placed: ResolvedHudOf<Id>['placed'];
    /** a block with no node is not drawn */
    blocks: Partial<Record<Id, ReactNode>>;
    panels: {
        listed: readonly Id[];
        /** the block that also gets the panels tile */
        host: Id;
        /** the box of a panel opened over the screen */
        overlay: Rect;
        nameOf(id: Id): string;
        labels: { button: string; close: string };
        /** opened by the screen itself; matters only when the block has no place */
        demand?: { id: Id; close(): void } | null;
    };
    /** `keepLaidOut` stays in the layout, unseen */
    hide?: { all: boolean; keepLaidOut?: Id };
    children?: ReactNode;
}) {
    const { demand, overlay } = panels;

    const demanded =
        demand && !placed[demand.id] && blocks[demand.id] != null
            ? demand.id
            : null;

    const [picked, setPicked] = useState<Id | null>(null);

    const [seen, setSeen] = useState(demanded);

    if (seen !== demanded) {
        setSeen(demanded);

        if (demanded) setPicked(null);
    }

    const listed = panels.listed.filter((id) => blocks[id] != null);

    const open = picked && listed.includes(picked) ? picked : demanded;

    const close = () => {
        if (open && open === demanded) demand?.close();

        setPicked(null);
    };

    // closing a demanded panel unmounts it, with whatever was being typed there
    useEscape(!!open, (e) => {
        if (open !== demanded || !isTyping(e.target)) close();
    });

    const context = useMemo(
        () => ({
            listed: panels.listed,
            open: (id: string) => setPicked(id as Id),
        }),
        [panels.listed]
    );

    return (
        <HudPanelsContext value={context}>
            <div data-hud-grid="">
                {ids.map((id) => {
                    const at = placed[id];

                    const panel =
                        !at && (listed.includes(id) || id === demanded);

                    if (!blocks[id] || !(at || panel)) return null;

                    const keep = id === hide?.keepLaidOut;

                    const all = !!hide?.all;

                    return (
                        <HudSlot
                            key={id}
                            id={id}
                            zone={at?.zone ?? 'r2'}
                            px={at?.px ?? overlay}
                            hidden={panel ? open !== id : !keep && all}
                            veiled={keep && all}
                            overlay={panel}
                        >
                            {panel && (
                                <HudButton
                                    className={cn(
                                        HUD_FRAME_PANEL,
                                        'pointer-events-auto mb-1 min-h-8 shrink-0 self-end px-3 text-sm whitespace-nowrap'
                                    )}
                                    onClick={close}
                                >
                                    {panels.labels.close}
                                </HudButton>
                            )}
                            {blocks[id]}
                            {id === panels.host && listed.length > 0 && (
                                <FoldedPanels
                                    ids={listed}
                                    open={open}
                                    onPick={(next) =>
                                        next ? setPicked(next) : close()
                                    }
                                    nameOf={panels.nameOf}
                                    label={panels.labels.button}
                                />
                            )}
                        </HudSlot>
                    );
                })}
                {children}
            </div>
        </HudPanelsContext>
    );
}

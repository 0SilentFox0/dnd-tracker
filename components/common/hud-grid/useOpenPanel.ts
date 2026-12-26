'use client';

import { type ReactNode, useState } from 'react';

import { useEscape } from '@/lib/hooks/common';
import type { ResolvedHudOf } from '@/lib/utils/common/hud-layout';
import { isTyping } from '@/lib/utils/common/is-typing';

/** Which folded panel is open over the grid, and what the screen itself asked to open */
export function useOpenPanel<Id extends string>(
    placed: ResolvedHudOf<Id>['placed'],
    blocks: Partial<Record<Id, ReactNode>>,
    panels: {
        listed: readonly Id[];
        demand?: { id: Id; close(): void } | null;
    }
) {
    const { demand } = panels;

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

    return { demanded, listed, open, close, setPicked };
}

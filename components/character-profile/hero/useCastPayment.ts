import { useState } from 'react';

import type { SheetMagicLayer } from '@/types/characters/sheet';

/** The chosen way of paying for a cast outside battle; health in place of the usual payment is never chosen by default */
export function useCastPayment(
    layer: SheetMagicLayer | undefined,
    spellId: string,
    ritual: boolean
) {
    const [picked, setPicked] = useState('');

    const cast = ritual ? undefined : layer?.casts?.[spellId];

    // where the system pays, its own level picker stands and these are extras
    const own = layer?.pay === 'system';

    const options = cast?.options ?? [];

    const fallback = own
        ? undefined
        : options.find((o) => !o.health || layer?.pay === 'health')?.key;

    const slotKey = options.some((o) => o.key === picked) ? picked : fallback;

    return {
        title: layer?.castTitle,
        options,
        reason: cast?.reason,
        slotKey,
        blocked: !!cast && !own && !slotKey,
        pick: (key: string) =>
            setPicked(own && key === slotKey ? '' : key),
    };
}

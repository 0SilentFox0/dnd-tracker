'use client';

import { createContext } from 'react';

import { isForbiddenInMechanic } from '@/lib/utils/rules/mechanics/mechanic-fields';

/** Set around the editor of a campaign mechanic: its pickers offer only what the mechanic schema takes */
export const MechanicScopeContext = createContext(false);

/** A word of the pickers may name a trigger, an effect, a field or a limit */
export const offeredInMechanic = (word: string): boolean =>
    !isForbiddenInMechanic([
        { event: word },
        { kind: word },
        { [word]: true },
        { limits: { [word]: true } },
    ]);

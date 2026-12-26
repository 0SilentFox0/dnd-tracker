import { hitDicePool, restoreHitDice } from './hit-dice';

import type { RuleSystemRest } from '@/lib/utils/rules/systems/types/rest';
import { PACT_KEY } from '@/systems/d20/constants/slots';
import { d20Entries } from '@/systems/d20/rules/classes/entries';
import type { CharacterResources } from '@/types/characters/state';

const withoutPact = (slots: CharacterResources['slotsSpent']) =>
    slots &&
    Object.fromEntries(Object.entries(slots).filter(([k]) => k !== PACT_KEY));

export const d20Rest: RuleSystemRest = {
    kinds: ['short', 'long'],
    apply(kind, r, { classes, kept, rules }) {
        if (kind === 'short')
            return {
                ...r,
                slotsSpent: withoutPact(r.slotsSpent),
                shortRestOpen: true,
            };

        return {
            hitDiceSpent: restoreHitDice(
                r.hitDiceSpent,
                hitDicePool([...d20Entries(classes)]),
                rules.outOfCombat.longRestHitDice
            ),
            exhaustion: Math.max(0, (r.exhaustion ?? 0) - 1),
            charges: r.charges,
            ...kept,
        };
    },
    benefit: {
        restore: (r) => {
            const slots = withoutPact(r.slotsSpent) ?? {};

            return {
                ...r,
                slotsSpent: Object.keys(slots).length ? slots : undefined,
            };
        },
        /** The slot the cast itself paid stays spent after the pool refilled */
        keepCastSpend: (rested, before, cast) => {
            const paid =
                (cast.slotsSpent?.[PACT_KEY] ?? 0) -
                (before.slotsSpent?.[PACT_KEY] ?? 0);

            return paid > 0
                ? {
                      ...rested,
                      slotsSpent: { ...rested.slotsSpent, [PACT_KEY]: paid },
                  }
                : rested;
        },
    },
};

import type { SpellRow } from '../lib/types';

import type { NonRandomEffect } from '@/lib/utils/abilities/schema';
import type {
    SpellEffect,
    SpellResolution,
    SpellTargetFilter,
} from '@/lib/utils/spells/model/schema';

export type SaveExtras = Pick<
    Extract<SpellResolution, { kind: 'save' }>,
    'immunityAfterSave' | 'saveModeIf'
>;

/** `filter` and `resolution` are merged into the generated row, not replacing it. */
export type Override = Pick<SpellRow, 'spellEffects'> &
    Partial<Pick<SpellRow, 'dice' | 'dieSides' | 'targeting'>> & {
        filter?: SpellTargetFilter;
        resolution?: SaveExtras;
    };

export const fearImmunity: SaveExtras = { immunityAfterSave: { hours: 24 } };

export const strike = (damageType: string): NonRandomEffect => ({
    kind: 'dealDamage',
    amount: { spellRoll: 100 },
    damageType,
});

export const cond = (
    condition: string,
    n = 99,
    more: {
        saveEnds?: 'strength' | 'wisdom' | 'constitution';
        saveWhen?: 'trigger';
        escape?: true | number;
    } = {}
): SpellEffect => ({
    kind: 'applyCondition',
    condition,
    duration: { rounds: n },
    ...(more.saveEnds && {
        saveEnds: {
            ability: more.saveEnds,
            ...(more.saveWhen && { when: more.saveWhen }),
        },
    }),
    ...(more.escape && { escapeDc: more.escape }),
});

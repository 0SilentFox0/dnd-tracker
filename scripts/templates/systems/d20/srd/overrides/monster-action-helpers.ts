import type { SpellRow } from '../lib/types';

import type { NonRandomEffect } from '@/lib/utils/abilities/schema';
import type {
    SpellEffect,
    SpellResolution,
    SpellTargetFilter,
} from '@/lib/utils/spells/model/schema';

export type SaveExtras = Pick<
    Extract<SpellResolution, { kind: 'save' }>,
    'immunityAfterSave' | 'saveModeIf' | 'onSuccessEffects'
>;

/** `filter` and `resolution` are merged into the generated row, not replacing it. */
export type Override = Pick<SpellRow, 'spellEffects'> &
    Partial<Pick<SpellRow, 'dice' | 'dieSides' | 'targeting'>> & {
        filter?: SpellTargetFilter;
        resolution?: SaveExtras;
        autoResolve?: true;
    };

type Breakable = NonNullable<
    Extract<SpellEffect, { kind: 'applyCondition' }>['breakable']
>;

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
        breakable?: Breakable;
        endsOn?: 'sourceDown' | 'outOfSight';
        breakOnDamage?: true;
        linkedTo?: string;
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
    ...(more.breakable && { breakable: more.breakable }),
    ...(more.endsOn && { endsOn: [more.endsOn] }),
    ...(more.breakOnDamage && { breakOnDamage: true }),
    ...(more.linkedTo && { linkedToCondition: more.linkedTo }),
});

export const withFilter = (
    filter: SpellTargetFilter,
    o: Override
): Override => ({
    ...o,
    filter: { ...o.filter, ...filter },
});

export const sizedTo = (max: NonNullable<SpellTargetFilter['sizes']>['max']) =>
    ({ sizes: { max } }) satisfies SpellTargetFilter;

export const grappledBy: SpellTargetFilter = {
    conditions: ['grappledByCaster'],
};

export const ifSize = (
    max: Exclude<NonNullable<SpellTargetFilter['sizes']>['max'], 'belowCaster'>,
    then: SpellEffect[]
): SpellEffect => ({
    kind: 'when',
    if: { type: 'targetSize', who: 'eventTarget', max },
    then: then as NonRandomEffect[],
});

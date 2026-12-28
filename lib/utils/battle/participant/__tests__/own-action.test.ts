import { describe, expect, it } from 'vitest';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import {
    applyBonusActionUsed,
    applyMainActionUsed,
} from '@/lib/utils/battle/participant';
import {
    endOwnActionStates,
    spendKeepingNew,
} from '@/lib/utils/battle/participant/own-action';
import { spendCastEconomy } from '@/lib/utils/battle/spell/cast/steps/finish';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { SpellDefinition } from '@/lib/utils/spells/model/schema';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';

const effect = (id: string, endsOn?: ActiveEffect['endsOn']): ActiveEffect => ({
    id,
    name: id,
    type: 'condition',
    duration: 5,
    appliedAt: { round: 1, timestamp: new Date(0) },
    effects: [{ type: id, value: 1 }],
    ...(endsOn && { endsOn }),
});

const bearer = (): BattleParticipant => {
    const p = makeParticipant({ id: 'n' });

    return {
        ...p,
        battleData: {
            ...p.battleData,
            activeEffects: [effect('invisible', ['ownAction']), effect('prone')],
        },
    };
};

const ids = (p: BattleParticipant) => p.battleData.activeEffects.map((e) => e.id);

describe('ownAction states', () => {
    it('end when the bearer spends an action, a bonus action or a reaction', () => {
        expect(ids(applyMainActionUsed(bearer(), DEFAULT_RULES))).toEqual(['prone']);
        expect(ids(applyBonusActionUsed(bearer(), DEFAULT_RULES))).toEqual(['prone']);
        expect(
            ids(spendCastEconomy(
                bearer(),
                { cost: 'reaction' } as SpellDefinition,
                { isDMCast: false },
                DEFAULT_RULES
            ))
        ).toEqual(['prone']);
    });

    it('states without the marker are untouched', () => {
        const p = makeParticipant({ id: 'x' });

        expect(applyMainActionUsed(p, DEFAULT_RULES).battleData.activeEffects).toEqual(
            p.battleData.activeEffects
        );
    });

    it('endOwnActionStates can keep chosen ids', () => {
        expect(
            ids(endOwnActionStates(bearer(), new Set(['invisible'])))
        ).toEqual(['invisible', 'prone']);
    });

    it('spendKeepingNew keeps the state the spending ability just granted', () => {
        const old = effect('invisible', ['ownAction']);

        const holding = (...activeEffects: ActiveEffect[]) => ({
            ...bearer(),
            battleData: { ...bearer().battleData, activeEffects },
        });

        const after = (p: BattleParticipant) =>
            ids(
                spendKeepingNew(
                    p,
                    (x) => applyBonusActionUsed(x, DEFAULT_RULES),
                    [old]
                )
            );

        expect(after(holding(old, effect('fresh', ['ownAction'])))).toEqual([
            'fresh',
        ]);
        expect(after(holding(effect('invisible', ['ownAction'])))).toEqual([
            'invisible',
        ]);
    });
});

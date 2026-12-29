// The odd answers of today's action economy, each with the whole state it leaves
import { spellsOf } from '../magic-layers-parity/world';

import { EffectMarker } from '@/lib/constants/battle';
import { castSpellInputSchema } from '@/lib/schemas/battle/battles';
import { context } from '@/lib/server/battles/__tests__/mutations/fixtures';
import { createAbilityActionMutation } from '@/lib/server/battles/mutations/ability-action/ability-action-mutation';
import { createBonusActionMutation } from '@/lib/server/battles/mutations/bonus-action/bonus-action-mutation';
import { serverSpellMutation } from '@/lib/server/battles/mutations/spell/spell-default';
import { makeEffect, resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import type { AnyEffect } from '@/lib/utils/abilities/schema/effects/effects';
import {
    type Base,
    rulesFor,
    SWORD,
    unit,
    type UnitSpec,
} from '@/lib/utils/battle/attack/__tests__/counter-blow/kit';
import type { BattleMutationContext } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import type { Ability, ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

export const rules = rulesFor('dnd5e' as Base);

export const ability = (
    id: string,
    trigger: Ability['trigger'],
    effects: object[] = []
): ResolvedAbility =>
    resolved({ id, trigger, effects: effects as AnyEffect[] }, { id });

export const marked = (type: string, id = type) =>
    makeEffect(id, {
        type: 'debuff',
        effects: [{ type, value: 100 }] as never,
    });

/** A state that ends with its bearer's own action */
export const stance = makeEffect('stance', { endsOn: ['ownAction'] });

export const HIT = ability('jab', { event: 'action' }, [
    {
        kind: 'applyCondition',
        condition: EffectMarker.NO_FREE_ATTACKS,
        duration: { rounds: 1 },
        target: 'self',
    },
]);

export const QUICK = ability('quick', { event: 'bonusAction' }, [
    {
        kind: 'applyCondition',
        condition: EffectMarker.NO_FREE_ATTACKS,
        duration: { rounds: 1 },
        target: 'self',
    },
]);

export interface Fighter extends UnitSpec {
    flags?: Partial<BattleParticipant['actionFlags']>;
    data?: Partial<BattleParticipant['battleData']>;
}

export function fighter(spec: Fighter): BattleParticipant {
    const p = unit(rules, { attacks: [SWORD], ...spec });

    return {
        ...p,
        actionFlags: { ...p.actionFlags, ...spec.flags },
        battleData: { ...p.battleData, ...spec.data },
    };
}

export const fight = (
    participants: BattleParticipant[],
    over: Partial<BattleMutationContext> = {}
): BattleMutationContext => {
    const base = context({ participants, isDM: true, rng: () => 0.5 });

    return { ...base, meta: { ...base.meta, rules }, userId: 'dm', ...over };
};

export const stateOf = (participants: BattleParticipant[], id: string) => {
    const p = participants.find(
        (x) => x.basicInfo.id === id
    ) as BattleParticipant;

    return {
        flags: p.actionFlags,
        pool: p.battleData.pendingExtraActions,
        restricted: p.battleData.restrictedActions,
        attacksLeft: p.battleData.attacksLeft,
        strikeBacks: p.battleData.strikeBacks,
        effects: p.battleData.activeEffects.map((e) => e.id),
    };
};

export const flags = (
    action: boolean,
    bonus: boolean,
    reaction: boolean,
    extraTurn = false
) => ({
    hasUsedAction: action,
    hasUsedBonusAction: bonus,
    hasUsedReaction: reaction,
    hasExtraTurn: extraTurn,
});

const noSummons = { loadPool: async () => ({ units: [], races: [] }) };

export const useAction = createAbilityActionMutation(noSummons);

export const useBonus = createBonusActionMutation(noSummons);

export async function castReaction(
    participants: BattleParticipant[],
    casterId: string
) {
    const row = {
        ...spellsOf('srd-5.2').find((s) => s.cost === 'reaction')!,
        id: 'snap',
        level: 0,
        campaignId: 'c1',
        casting: null,
        targeting: { kind: 'self' },
        spellEffects: [],
    };

    const spell = serverSpellMutation({
        loadSpell: async () => row as never,
        loadSpells: async () => [],
        loadInterruptSpells: async () => [],
        ...noSummons,
    } as never);

    const body = castSpellInputSchema.parse({
        casterId,
        spellId: row.id,
        targetIds: [casterId],
    });

    const knowing = participants.map((p) => ({
        ...p,
        spellcasting: { ...p.spellcasting, knownSpells: [row.id] },
    }));

    return spell(fight(knowing), body);
}

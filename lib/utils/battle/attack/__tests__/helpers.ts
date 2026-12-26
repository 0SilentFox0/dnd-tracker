import {
    AttackType,
    ParticipantSide,
    ParticipantSourceType,
} from '@/lib/constants/battle';
import { makeParticipant, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { mechanicAbilities } from '@/lib/utils/abilities/build/mechanics';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import type { StrikeBackRequest } from '@/lib/utils/abilities/engine/core/types';
import {
    counterStrike,
    type CounterStrikeInput,
    type CounterStrikeResult,
} from '@/lib/utils/battle/attack/counter-strike';
import { answerStrikeBacks } from '@/lib/utils/battle/attack-phase/strike-back';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { seedReadyMechanics } from '@/lib/utils/rules/mechanics/ready/seed';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

export type RetaliationInput = CounterStrikeInput & {
    attackRoll?: { isCriticalFail: boolean };
};

export const SWORD: BattleAttack = {
    id: 'sw',
    name: 'Меч',
    type: AttackType.MELEE,
    attackBonus: 5,
    damageDice: '1d6',
    damageType: 'slashing',
};

export function swordUnit(
    id: string,
    side: ParticipantSide,
    abilities?: ResolvedAbility[]
): BattleParticipant {
    const p = makeParticipant({ id, side, hp: 300, maxHp: 300, abilities });

    return {
        ...p,
        basicInfo: { ...p.basicInfo, sourceType: ParticipantSourceType.UNIT },
        battleData: { ...p.battleData, attacks: [SWORD] },
    };
}

/** Fixture rules are not parsed: seed them as reading the stored JSON would */
const seeded = (rules: CounterStrikeInput['rules']) =>
    seedReadyMechanics(rules, rules);

/** The ready mechanic's ability runs on the strike and the core strikes back; `provoked` is the d20 provocation */
export function resolveRetaliation({
    attackRoll,
    ...input
}: RetaliationInput): CounterStrikeResult | null {
    if (input.provoked) return counterStrike(input);

    const { attackerId, defenderId, round, criticalEffect } = input;

    const rules = seeded(input.rules);

    const own = mechanicAbilities(rules, 'units');

    const participants = input.participants.map((p) => {
        const abilities = p.battleData.resolvedAbilities;

        return p.basicInfo.id !== defenderId ||
            abilities.some((a) => a.source.type === 'mechanic')
            ? p
            : {
                  ...p,
                  battleData: {
                      ...p.battleData,
                      resolvedAbilities: [...abilities, ...own],
                  },
              };
    });

    const attackKind = attackKindOf(input.attack.type);

    const requests: StrikeBackRequest[] = [];

    const fired = runAbilities(
        participants,
        {
            type: 'attack',
            phase: 'after',
            actorId: attackerId,
            targetId: defenderId,
            attackKind,
        },
        {
            round,
            rng: input.rng,
            rules,
            onStrikeBack: (r) => requests.push(r),
        }
    );

    const out = answerStrikeBacks({
        participants: fired.participants,
        attackerId,
        defenderId,
        attackKind,
        criticalEffect,
        round,
        rules,
        sceneState: input.sceneState,
        requests,
        context: {
            first: true,
            blocked:
                !!attackRoll?.isCriticalFail ||
                criticalEffect?.effect.type === 'ignore_reactions',
        },
        strike: (provoked, from) => {
            const r = counterStrike({
                ...input,
                rules,
                provoked,
                ...(from && {
                    participants: from.participants,
                    sceneState: from.sceneState,
                }),
            });

            return (
                r && {
                    participants: r.participants,
                    actions: [r.battleAction],
                    sceneState: r.sceneState,
                }
            );
        },
    });

    return out.actions.length
        ? {
              participants: out.participants,
              battleAction: out.actions[0],
              sceneState: out.sceneState,
          }
        : null;
}

function kit() {
    const retaliate = (
        ps: BattleParticipant[],
        map?: BattleMapConfig,
        rng: () => number = seq(0.85)
    ) =>
        resolveRetaliation({
            rules: DEFAULT_RULES,
            participants: ps,
            attackerId: 'a',
            defenderId: 'd',
            attack: SWORD,
            attackRoll: { isCriticalFail: false },
            round: 1,
            battleId: 'b1',
            rng,
            ...(map && { map }),
        });

    const retaliateTimes = (
        ps: BattleParticipant[],
        tries: number
    ): boolean[] => {
        let order = ps;

        return Array.from({ length: tries }, () => {
            const r = retaliate(order);

            if (r) order = r.participants;

            return r !== null;
        });
    };

    return {
        mode: 'ready mechanic',
        resolveRetaliation,
        retaliate,
        retaliateTimes,
        usedOf: (p: BattleParticipant) => p.battleData.strikeBacks,
    };
}

export const RETALIATION_KITS = [kit()];

export const { retaliate } = RETALIATION_KITS[0];

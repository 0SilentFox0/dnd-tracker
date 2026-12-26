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
import type { SystemMeta } from '@/lib/utils/rules/systems/meta';
import { retaliationAfterAttack } from '@/systems/retaliation/rules/after-attack';
import { retaliationsUsedOf } from '@/systems/retaliation/rules/state';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

export type RetaliationInput = CounterStrikeInput & {
    attackRoll?: { isCriticalFail: boolean };
};

/** Retaliation as the module rules it (limits, accounting, crit-fail) on top of the core counter strike; `provoked` bypasses the module like the d20 provocation hook does */
export function resolveRetaliation({
    attackRoll,
    ...input
}: RetaliationInput): CounterStrikeResult | null {
    if (input.provoked) return counterStrike(input);

    const out = retaliationAfterAttack({
        participants: input.participants,
        attackerId: input.attackerId,
        defenderId: input.defenderId,
        criticalEffect: input.criticalEffect,
        first: true,
        round: input.round,
        rules: input.rules,
        sceneState: input.sceneState,
        critFail: attackRoll?.isCriticalFail,
        counterStrike: (provoked, from) => {
            const r = counterStrike({
                ...input,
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

    return (
        out && {
            participants: out.participants,
            battleAction: out.actions[0],
            sceneState: out.sceneState,
        }
    );
}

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

/** The campaign as `counterBlow` sees it: seeded from the same switch the module reads */
const seeded = (rules: CounterStrikeInput['rules']) =>
    seedReadyMechanics({ system: rules.system, actions: rules.actions }, rules, {
        preset: { base: 'd20', modules: [], mechanics: ['counterBlow'] },
    } as unknown as SystemMeta);

/** The same answer by the ready mechanic: its ability runs on the strike, the core strikes back */
function resolveByMechanic({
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

function kitOf(
    mode: string,
    resolve: typeof resolveRetaliation,
    usedOf: (p: BattleParticipant) => number | undefined
) {
    const retaliate = (
        ps: BattleParticipant[],
        map?: BattleMapConfig,
        rng: () => number = seq(0.85)
    ) =>
        resolve({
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
        mode,
        resolveRetaliation: resolve,
        retaliate,
        retaliateTimes,
        /** Where each side keeps its count of answers */
        usedOf,
    };
}

/** The module and the ready mechanic that replaces it, under the same expectations */
export const RETALIATION_KITS = [
    kitOf('module', resolveRetaliation, retaliationsUsedOf),
    kitOf('ready mechanic', resolveByMechanic, (p) => p.battleData.strikeBacks),
];

export const { retaliate } = RETALIATION_KITS[0];

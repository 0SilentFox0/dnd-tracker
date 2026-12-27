import { ParticipantSide } from '@/lib/constants/battle';
import {
    isAirborne,
    resolvedAbilitiesOf,
} from '@/lib/utils/abilities/engine/core/participants';
import {
    battleLimit,
    cooldownLeft,
    poolLeft,
    withinCountLimits,
} from '@/lib/utils/abilities/engine/core/run/usage';
import { HARMFUL_FLAGS } from '@/lib/utils/abilities/engine/effects/harmful-flags';
import {
    selfHpConditionMet,
    targetConditionMet,
} from '@/lib/utils/abilities/registry/condition-known-at-use';
import {
    deadTargetRules,
    isEligibleDeadTarget,
} from '@/lib/utils/abilities/target-rules';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import { isUp } from '@/lib/utils/battle/participant/state';
import { isMagicPool } from '@/lib/utils/battle/spell/pay/keys';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

export interface AbilityCharge {
    key: string;
    name: string;
    icon?: string | null;
    left: number;
    limit: number | null;
    per: 'battle' | 'round' | 'turn' | 'rest' | null;
    cooldownLeft: number;
}

export function abilityCharges(
    p: BattleParticipant,
    round: number,
    triggers: readonly string[] = ['bonusAction', 'action']
): AbilityCharge[] {
    return resolvedAbilitiesOf(p).flatMap((a): AbilityCharge[] => {
        if (!triggers.includes(a.trigger.event) || !a.limits) return [];

        const per = a.limits.perBattle
            ? 'battle'
            : a.limits.perRest
              ? 'rest'
              : a.limits.perRound
                ? 'round'
                : a.limits.perTurn
                  ? 'turn'
                  : null;

        const cooldown = cooldownLeft(p, a, round);

        if (!per && !a.limits.cooldownRounds) return [];

        const base = {
            key: a.key,
            name: a.name,
            icon: a.source.icon ?? undefined,
            cooldownLeft: cooldown,
        };

        if (!per)
            return [
                {
                    ...base,
                    left: cooldown > 0 ? 0 : 1,
                    limit: null,
                    per: null,
                },
            ];

        const limit = (
            per === 'battle' || per === 'rest'
                ? battleLimit(a.limits)
                : per === 'round'
                  ? a.limits.perRound
                  : a.limits.perTurn
        ) as number;

        const used =
            p.battleData.abilityUsage?.[a.key]?.[
                per === 'rest' ? 'battle' : per
            ] ?? 0;

        return [{ ...base, left: Math.max(0, limit - used), limit, per }];
    });
}

const isManeuver = (a: ResolvedAbility) =>
    a.effects.some((e) => e.kind === 'maneuver');

const HOSTILE = new Set(['dealDamage', 'dot', 'applyCondition']);

export type AbilityTargetSide = ParticipantSide | 'any' | 'allyOrSelf';

export function bonusTargetSide(a: ResolvedAbility): AbilityTargetSide | null {
    if (isManeuver(a)) return ParticipantSide.ENEMY;

    const aimed = a.effects.filter(
        (e) => 'target' in e && e.target === 'eventTarget'
    );

    if (aimed.length === 0) return null;

    if (a.targetSide) return a.targetSide;

    const hostile = aimed.some(
        (e) =>
            HOSTILE.has(e.kind) ||
            (e.kind === 'flag' && HARMFUL_FLAGS.has(e.flag)) ||
            ('flat' in e && typeof e.flat === 'number' && e.flat < 0) ||
            ('percent' in e && typeof e.percent === 'number' && e.percent < 0)
    );

    return hostile ? ParticipantSide.ENEMY : ParticipantSide.ALLY;
}

export interface PoolView {
    key: string;
    label: string;
    left: number;
    max: number;
}

export function poolViews(p: BattleParticipant): PoolView[] {
    // magic reserves have their own bar and counters, and no label of their own
    return Object.entries(p.battleData.pools ?? {})
        .filter(([key]) => !isMagicPool(key))
        .map(([key, pool]) => ({
            key,
            label: pool.label,
            left: poolLeft(p, key) ?? 0,
            max: pool.max,
        }));
}

export interface AbilityOption {
    ability: ResolvedAbility;
    cooldownLeft: number;
    pool?: PoolView & { cost: number };
}

export function abilityOptions(
    p: BattleParticipant,
    trigger: 'bonusAction' | 'action',
    round: number
): AbilityOption[] {
    const pools = poolViews(p);

    return resolvedAbilitiesOf(p)
        .filter(
            (a) =>
                a.trigger.event === trigger &&
                !a.limits?.legendaryCost &&
                !a.limits?.lair &&
                withinCountLimits(p, a) &&
                selfHpConditionMet(a, p)
        )
        .map((ability) => {
            const ref = ability.limits?.pool;

            const view = ref && pools.find((v) => v.key === ref.key);

            return {
                ability,
                cooldownLeft: cooldownLeft(p, ability, round),
                ...(view && ref && { pool: { ...view, cost: ref.cost } }),
            };
        });
}

export function usableAbilities(
    p: BattleParticipant,
    trigger: 'bonusAction' | 'action',
    round: number
): ResolvedAbility[] {
    return abilityOptions(p, trigger, round)
        .filter((o) => o.cooldownLeft === 0)
        .map((o) => o.ability);
}

export function abilityOnMap(
    map: BattleMapConfig | null | undefined,
    p: BattleParticipant
): boolean {
    return !!map && !!p.battleData.position;
}

export function needsBonusTarget(a: ResolvedAbility, onMap = false): boolean {
    if (onMap && isManeuver(a)) return false;

    return bonusTargetSide(a) !== null || deadTargetRules(a).requiresDead;
}

export function bonusTargetCandidates(
    a: ResolvedAbility,
    allies: BattleParticipant[],
    enemies: BattleParticipant[],
    owner?: BattleParticipant,
    map?: BattleMapConfig | null
): BattleParticipant[] {
    const rules = deadTargetRules(a);

    if (rules.requiresDead)
        return [...allies, ...enemies].filter((p) =>
            isEligibleDeadTarget(rules, p, owner)
        );

    const selfId = owner?.basicInfo.id;

    const side = bonusTargetSide(a);

    const wantEnemy = side === ParticipantSide.ENEMY;

    const sided =
        side === 'any'
            ? [...allies, ...enemies]
            : owner
              ? [...allies, ...enemies].filter(
                    (p) => isHostile(map, owner, p) === wantEnemy
                )
              : wantEnemy
                ? enemies
                : allies;

    const pool = sided.filter(
        (p) =>
            isUp(p) &&
            !isAirborne(p) &&
            (!owner || targetConditionMet(a, owner, p))
    );

    return (a.targetSide &&
        a.targetSide !== 'any' &&
        a.targetSide !== 'allyOrSelf') ||
        a.effects.some((e) => e.kind === 'guard')
        ? pool.filter((p) => p.basicInfo.id !== selfId)
        : pool;
}

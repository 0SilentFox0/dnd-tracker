import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { AttackType } from '@/lib/constants/battle';
import { auraKey } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { resolveFlat } from '@/lib/utils/abilities/engine/core/formula/amount';
import { staticEffectStrength } from '@/lib/utils/abilities/engine/core/formula/effect-strength';
import {
    scaleStateOf,
    withScale,
} from '@/lib/utils/abilities/engine/core/scales/state';
import { evaluateCondition } from '@/lib/utils/abilities/registry/conditions';
import type { Effect } from '@/lib/utils/abilities/schema';
import { isBakedStat, statFlag } from '@/lib/utils/abilities/schema/kinds';
import { isStaticCondition } from '@/lib/utils/abilities/schema/static-condition';
import { getAbilityModifier } from '@/lib/utils/common/calculations';
import { clamp } from '@/lib/utils/common/clamp';
import { asRecord } from '@/lib/utils/common/records/json';
import {
    carriesColumn,
    columnValueOf,
    withColumnValue,
} from '@/lib/utils/rules/systems/columns/participant-columns';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

const CAPPED_STAT_DEFAULT_CAP = 3;

type ModifyStat = Extract<Effect, { kind: 'modifyStat' }>;

/** A capped stat is a module's slot value; without the module's entry there is nothing to raise */
function bakeCapped(
    p: BattleParticipant,
    stat: string,
    flat: number
): BattleParticipant {
    const snapshotCap = asRecord(p.combatStats)[`${stat}Cap`];

    if (snapshotCap === undefined && !carriesColumn(p, stat)) return p;

    const cap =
        typeof snapshotCap === 'number' ? snapshotCap : CAPPED_STAT_DEFAULT_CAP;

    return withColumnValue(
        p,
        stat,
        clamp(columnValueOf(p, stat) + flat, -cap, cap)
    );
}

function bakeOne(
    p: BattleParticipant,
    e: ModifyStat,
    owner: BattleParticipant
): BattleParticipant {
    const flat = e.flat !== undefined ? resolveFlat(e.flat, owner) : 0;

    const pct = (base: number) =>
        flat +
        Math.floor(
            (base *
                (e.percent !== undefined ? resolveFlat(e.percent, owner) : 0)) /
                100
        );

    const cs = p.combatStats;

    switch (e.stat) {
        case 'maxHp': {
            const d = pct(cs.maxHp);

            return {
                ...p,
                combatStats: {
                    ...cs,
                    maxHp: cs.maxHp + d,
                    currentHp: cs.currentHp + d,
                },
            };
        }
        case 'speed':
            return {
                ...p,
                combatStats: { ...cs, speed: cs.speed + pct(cs.speed) },
            };
        case 'minTargets':
        case 'maxTargets':
            return {
                ...p,
                combatStats: { ...cs, [e.stat]: cs[e.stat] + flat },
            };
        case 'initiative':
            return {
                ...p,
                abilities: {
                    ...p.abilities,
                    baseInitiative: p.abilities.baseInitiative + flat,
                    initiative: p.abilities.initiative + flat,
                    initiativeBonus: (p.abilities.initiativeBonus ?? 0) + flat,
                },
            };
        case 'spellSlots': {
            const slots = { ...p.spellcasting.spellSlots };

            for (const level of e.spellLevels ?? []) {
                const s = slots[String(level)] ?? { max: 0, current: 0 };

                slots[String(level)] = {
                    max: s.max + flat,
                    current: s.current + flat,
                };
            }

            return {
                ...p,
                spellcasting: { ...p.spellcasting, spellSlots: slots },
            };
        }
        case 'scale': {
            const state = e.scale ? scaleStateOf(p, e.scale) : undefined;

            return state && e.scale
                ? withScale(p, e.scale, state.value + flat)
                : p;
        }
        default: {
            if (statFlag(e.stat, 'capped')) return bakeCapped(p, e.stat, flat);

            if (!(ABILITY_KEYS as readonly string[]).includes(e.stat)) return p;

            const stat = e.stat as (typeof ABILITY_KEYS)[number];

            const own: number | undefined = p.abilities[stat];

            if (own === undefined) return p;

            const score =
                e.atLeast !== undefined
                    ? Math.max(own, e.atLeast)
                    : own + flat;

            return {
                ...p,
                abilities: {
                    ...p.abilities,
                    [stat]: score,
                    modifiers: {
                        ...p.abilities.modifiers,
                        [stat]: getAbilityModifier(score),
                    },
                },
            };
        }
    }
}

export const bakesNow = (a: ResolvedAbility, p: BattleParticipant) =>
    a.trigger.event === 'passive' &&
    (!a.condition ||
        (isStaticCondition(a.condition) &&
            evaluateCondition(a.condition, {
                owner: p,
                event: null,
                participants: [p],
            })));

/** Only the ranged max-targets bonus is applied per attack kind; every other targets modifier is baked into the stat. */
export const isKindScopedTargets = (e: ModifyStat) =>
    e.stat === 'maxTargets' &&
    e.attackKind === AttackType.RANGED &&
    (e.target ?? 'self') === 'self';

export function kindTargetsBonus(
    p: BattleParticipant,
    kind: string
): number {
    return (p.battleData.resolvedAbilities ?? [])
        .filter((a) => bakesNow(a, p))
        .flatMap((a) => a.effects)
        .filter(
            (e): e is ModifyStat =>
                e.kind === 'modifyStat' &&
                e.stat === 'maxTargets' &&
                e.attackKind === kind &&
                isKindScopedTargets(e)
        )
        .reduce(
            (sum, e) =>
                sum + (e.flat !== undefined ? resolveFlat(e.flat, p) : 0),
            0
        );
}

function bakedEffects(
    p: BattleParticipant
): { ability: ResolvedAbility; effect: ModifyStat; target: string }[] {
    return (p.battleData.resolvedAbilities ?? [])
        .filter((a) => bakesNow(a, p))
        .flatMap((ability) =>
            ability.effects
                .filter(
                    (e): e is ModifyStat =>
                        e.kind === 'modifyStat' &&
                        isBakedStat(e.stat) &&
                        !isKindScopedTargets(e)
                )
                .map((effect) => ({
                    ability,
                    effect,
                    target: effect.target ?? 'self',
                }))
        );
}

export function bakePassives(p: BattleParticipant): BattleParticipant {
    return bakedEffects(p)
        .filter((x) => x.target === 'self')
        .sort(
            (a, b) =>
                Number(a.effect.atLeast !== undefined) -
                Number(b.effect.atLeast !== undefined)
        )
        .reduce((acc, { effect }) => bakeOne(acc, effect, p), p);
}

export function applyBakedAuras(
    ps: BattleParticipant[],
    newIds: Set<string>
): BattleParticipant[] {
    const sources = ps.map((source) => ({
        source,
        baked: bakedEffects(source).filter(
            (x) => x.target === 'allAllies' || x.target === 'allEnemies'
        ),
    }));

    return ps.map((r) => {
        const groups = new Map<
            string,
            { effect: ModifyStat; source: BattleParticipant; fresh: boolean }[]
        >();

        for (const { source, baked } of sources) {
            for (const { ability, effect, target } of baked) {
                const sameSide = r.basicInfo.side === source.basicInfo.side;

                if (target === 'allAllies' ? !sameSide : sameSide) continue;

                const key = `${auraKey(ability)}:${effect.stat}:${effect.scale ?? ''}`;

                const list = groups.get(key) ?? [];

                list.push({
                    effect,
                    source,
                    fresh:
                        newIds.has(source.basicInfo.id) ||
                        newIds.has(r.basicInfo.id),
                });
                groups.set(key, list);
            }
        }

        let out = r;

        for (const list of groups.values()) {
            if (list.some((x) => !x.fresh)) continue;

            const best = list.reduce((a, b) =>
                staticEffectStrength(b.effect, b.source) >
                staticEffectStrength(a.effect, a.source)
                    ? b
                    : a
            );

            out = bakeOne(out, best.effect, best.source);
        }

        return out;
    });
}

export function bakedStatSources(
    p: BattleParticipant,
    stat: string
): {
    label: string;
    value: number;
    sourceType: ResolvedAbility['source']['type'];
}[] {
    return (p.battleData.resolvedAbilities ?? [])
        .filter((a) => bakesNow(a, p))
        .flatMap((a) =>
            a.effects
                .filter(
                    (e): e is ModifyStat =>
                        e.kind === 'modifyStat' &&
                        e.stat === stat &&
                        (e.target ?? 'self') === 'self'
                )
                .map((e) => ({
                    label: a.source.name,
                    value: e.flat === undefined ? 0 : resolveFlat(e.flat, p),
                    sourceType: a.source.type,
                }))
        )
        .filter((x) => x.value !== 0);
}

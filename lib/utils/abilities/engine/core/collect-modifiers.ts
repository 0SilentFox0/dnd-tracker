import { staticEffectStrength } from './effect-strength';
import { resolveFlat } from './flat';
import {
    findParticipant,
    isActive,
    isDormant,
    isEscaped,
    resolvedAbilitiesOf,
} from './participants';

import type { AbilityKey } from '@/lib/constants/abilities';
import type { DndSkill } from '@/lib/constants/skills';
import { textRef } from '@/lib/i18n/text-ref';
import { abilityLabel } from '@/lib/utils/abilities/build/resolve';
import { legacyActiveEffectModifiers } from '@/lib/utils/abilities/engine/effects/legacy-active-effects';
import { countMarks } from '@/lib/utils/abilities/engine/effects/marks';
import { liveActiveEffects } from '@/lib/utils/abilities/engine/effects/zone-effects';
import {
    evaluateCondition,
    hasCreatureTypeCondition,
} from '@/lib/utils/abilities/registry/conditions';
import type {
    AnyEffect,
    AttackKind,
    DamageKind,
    FlagEffect,
    FlagKey,
    StaticEffect,
    StatKey,
} from '@/lib/utils/abilities/schema';
import {
    isBakedStat,
    isStaticEffect,
} from '@/lib/utils/abilities/schema/kinds';
import { effectName } from '@/lib/utils/battle/common/terms';
import type {
    AbilityEvent,
    AbilitySource,
    ResolvedAbility,
} from '@/types/abilities';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export type ModifierQuery =
    | {
          stat: StatKey;
          attackKind?: AttackKind;
          saveAbility?: AbilityKey;
          skill?: DndSkill;
          checkAbility?: AbilityKey;
      }
    | { stats: readonly StatKey[] }
    | {
          damage: {
              kind: DamageKind;
              school?: string | null;
              targetId?: string;
              ability?: AbilityKey;
          };
      }
    | { flag: FlagKey }
    | { flags: readonly FlagKey[] }
    | { systemKind: string; event?: AbilityEvent | null };

export interface ModifierEntry {
    label: LogLine;
    sourceType: AbilitySource['type'] | 'effect' | 'action';
    flat: number;
    percent: number;
    atLeast?: number;
    roll?: string;
    times?: number;
    flag?: FlagEffect;
    icon?: string | null;
    source?: LogLine;
    condition?: string;
    effect?: AnyEffect;
    stat?: StatKey;
    ownerId?: string;
    ability?: Pick<ResolvedAbility, 'key' | 'limits'>;
}

type EntryMeta = Pick<
    ModifierEntry,
    'label' | 'sourceType' | 'icon' | 'source' | 'condition' | 'ability'
>;

export interface DiceBonus {
    dice: string;
    times: number;
    label: LogLine;
}

export interface ModifierResult {
    flat: number;
    percent: number;
    atLeast?: number;
    flags: FlagEffect[];
    entries: ModifierEntry[];
    rolls: DiceBonus[];
}

function matchesQuery(effect: AnyEffect, query: ModifierQuery): boolean {
    if ('systemKind' in query) return effect.kind === query.systemKind;

    if ('stats' in query)
        return (
            effect.kind === 'modifyStat' &&
            query.stats.includes(effect.stat) &&
            !effect.saveAbility &&
            !effect.skill &&
            !effect.checkAbility &&
            !effect.attackKind
        );

    if ('stat' in query) {
        return (
            effect.kind === 'modifyStat' &&
            effect.stat === query.stat &&
            (!effect.saveAbility || effect.saveAbility === query.saveAbility) &&
            (!effect.skill || effect.skill === query.skill) &&
            (!effect.checkAbility ||
                effect.checkAbility === query.checkAbility) &&
            (!effect.attackKind ||
                !query.attackKind ||
                effect.attackKind === query.attackKind)
        );
    }

    if ('damage' in query) {
        if (effect.kind !== 'damageBonus') return false;

        const { kind, school, ability } = query.damage;

        const f = effect.filter;

        const kindOk =
            f.kind === 'all' ||
            f.kind === kind ||
            (f.kind === 'physical' && kind !== 'magic');

        return (
            kindOk &&
            !(kind === 'magic' && f.school && school && f.school !== school) &&
            !(f.ability && ability && f.ability !== ability)
        );
    }

    if ('flags' in query)
        return effect.kind === 'flag' && query.flags.includes(effect.flag);

    return effect.kind === 'flag' && effect.flag === query.flag;
}

const outOfPlay = (source: BattleParticipant, subject: BattleParticipant) =>
    isEscaped(source) || isEscaped(subject);

export function appliesTo(
    target: StaticEffect['target'],
    source: BattleParticipant,
    subject: BattleParticipant
): boolean {
    switch (target ?? 'self') {
        case 'self':
            return source.basicInfo.id === subject.basicInfo.id;
        case 'allAllies':
            return (
                source.basicInfo.side === subject.basicInfo.side &&
                (source.basicInfo.id === subject.basicInfo.id ||
                    !outOfPlay(source, subject))
            );
        case 'allEnemies':
            return (
                source.basicInfo.side !== subject.basicInfo.side &&
                !outOfPlay(source, subject) &&
                !isDormant(subject)
            );
        default:
            return false;
    }
}

export function isAuraTarget(target: StaticEffect['target']): boolean {
    return target === 'allAllies' || target === 'allEnemies';
}

// Editor-made ids ("a1", "a2"…) repeat across owners, so they only dedupe within one source; library ids are global.
export function auraKey(ability: ResolvedAbility): string {
    return /^a\d+$/.test(ability.id) ? ability.key : ability.id;
}

export function collectModifiers(
    participants: BattleParticipant[],
    participantId: string,
    query: ModifierQuery,
    extra: StaticEffect[] = [],
    opts: { suppressed?: (effect: ActiveEffect) => boolean } = {}
): ModifierResult {
    const result: ModifierResult = {
        flat: 0,
        percent: 0,
        flags: [],
        entries: [],
        rolls: [],
    };

    const subject = findParticipant(participants, participantId);

    if (!subject) return result;

    const push = (entry: ModifierEntry) => {
        if (entry.flag) result.flags.push(entry.flag);

        result.flat += entry.flat;
        result.percent += entry.percent;

        if (entry.atLeast !== undefined)
            result.atLeast = Math.max(result.atLeast ?? 0, entry.atLeast);

        if (entry.roll)
            result.rolls.push({
                dice: entry.roll,
                times: entry.times ?? 1,
                label: entry.label,
            });

        result.entries.push(entry);
    };

    const entryOf = (
        effect: AnyEffect,
        owner: BattleParticipant,
        meta: EntryMeta
    ): ModifierEntry | null => {
        if (!matchesQuery(effect, query)) return null;

        if ('systemKind' in query) {
            const { ability, ...rest } = meta;

            return {
                ...rest,
                flat: 0,
                percent: 0,
                effect,
                ownerId: owner.basicInfo.id,
                ...(ability && { ability }),
            };
        }

        const staticEffect = effect as StaticEffect;

        if (staticEffect.kind === 'flag')
            return { ...meta, flat: 0, percent: 0, flag: staticEffect };

        let multiplier = 1;

        if (staticEffect.kind === 'damageBonus' && staticEffect.perMark) {
            const targetId =
                'damage' in query ? query.damage.targetId : undefined;

            multiplier = targetId
                ? countMarks(
                      findParticipant(participants, targetId),
                      staticEffect.perMark,
                      owner.basicInfo.id
                  )
                : 0;

            if (multiplier === 0) return null;
        }

        const flat =
            (staticEffect.flat !== undefined ? resolveFlat(staticEffect.flat, owner) : 0) *
            multiplier;

        const percent =
            (staticEffect.percent !== undefined
                ? resolveFlat(staticEffect.percent, owner)
                : 0) * multiplier;

        return {
            ...meta,
            flat,
            percent,
            ...(staticEffect.kind === 'modifyStat' &&
                'stats' in query && { stat: staticEffect.stat }),
            ...(staticEffect.kind === 'modifyStat' &&
                staticEffect.atLeast !== undefined && { atLeast: staticEffect.atLeast }),
            ...(staticEffect.roll !== undefined && {
                roll: staticEffect.roll,
                times: multiplier,
            }),
        };
    };

    const add = (
        effect: AnyEffect,
        owner: BattleParticipant,
        meta: EntryMeta
    ) => {
        const entry = entryOf(effect, owner, meta);

        if (entry) push(entry);
    };

    const isSystemQuery = 'systemKind' in query;

    const skipPassive = 'stat' in query && isBakedStat(query.stat);

    if (!skipPassive) {
        const auras = new Map<
            string,
            { entries: ModifierEntry[]; strength: number }
        >();

        for (const source of participants) {
            if (source !== subject && !isActive(source)) continue;

            for (const ability of resolvedAbilitiesOf(source)) {
                if (ability.trigger.event !== 'passive') continue;

                const targetId =
                    'damage' in query ? query.damage.targetId : undefined;

                const event: AbilityEvent | null =
                    isSystemQuery && query.event
                        ? query.event
                        : hasCreatureTypeCondition(ability.condition) &&
                            targetId
                          ? {
                                type: 'spellCast' as const,
                                phase: 'before' as const,
                                actorId: source.basicInfo.id,
                                targetIds: [targetId],
                            }
                          : null;

                if (
                    ability.condition &&
                    !evaluateCondition(ability.condition, {
                        owner: source,
                        event,
                        participants,
                    })
                )
                    continue;

                const auraEntries: ModifierEntry[] = [];

                let auraStrength = 0;

                for (const effect of ability.effects) {
                    if (!isSystemQuery && !isStaticEffect(effect)) continue;

                    if (isSystemQuery && effect.kind !== query.systemKind)
                        continue;

                    if (
                        !appliesTo(
                            (effect as { target?: StaticEffect['target'] })
                                .target,
                            source,
                            subject
                        )
                    )
                        continue;

                    const entry = entryOf(effect, source, {
                        label: abilityLabel(ability),
                        sourceType: ability.source.type,
                        icon: ability.source.icon,
                        source: ability.source.label ?? ability.source.name,
                        ...(isSystemQuery && {
                            ability: { key: ability.key, limits: ability.limits },
                        }),
                    });

                    if (!entry) continue;

                    if (isSystemQuery) {
                        push(entry);
                    } else if (
                        isAuraTarget((effect as StaticEffect).target)
                    ) {
                        auraEntries.push(entry);
                        auraStrength += staticEffectStrength(
                            effect as StaticEffect,
                            source
                        );
                    } else {
                        push(entry);
                    }
                }

                if (auraEntries.length === 0) continue;

                const key = auraKey(ability);

                const kept = auras.get(key);

                if (!kept || auraStrength > kept.strength)
                    auras.set(key, {
                        entries: auraEntries,
                        strength: auraStrength,
                    });
            }
        }

        for (const { entries } of auras.values()) entries.forEach(push);
    }

    for (const ae of liveActiveEffects(subject, participants)) {
        if (ae.suppressedUntil !== undefined || opts.suppressed?.(ae)) continue;

        const owner =
            (ae.zone && findParticipant(participants, ae.zone.ownerId)) ||
            subject;

        const condition = ae.effects.find(
            (m) =>
                m.type === 'blinded' ||
                m.type === 'invisible' ||
                m.type === 'grappled'
        )?.type;

        for (const effect of ae.abilityEffects ??
            legacyActiveEffectModifiers(ae))
            add(effect, owner, {
                label: effectName(ae),
                sourceType: 'effect',
                icon: ae.icon ?? ae.source?.icon,
                source: effectName(ae),
                ...(condition && { condition }),
            });
    }

    for (const effect of extra)
        add(effect, subject, {
            label: textRef('abilityText.thisAction'),
            sourceType: 'action',
        });

    return result;
}

export function statWithModifiers(
    participants: BattleParticipant[],
    id: string,
    stat: StatKey,
    base: number,
    opts: { extra?: StaticEffect[]; attackKind?: AttackKind } = {}
): number {
    const m = collectModifiers(
        participants,
        id,
        { stat, attackKind: opts.attackKind },
        opts.extra
    );

    const value = Math.floor(base + m.flat + (base * m.percent) / 100);

    return m.atLeast === undefined ? value : Math.max(value, m.atLeast);
}

export interface StatDelta {
    flat: number;
    percent: number;
    atLeast?: number;
}

/** One pass for several plain stats; stats without any effect are absent from the map */
export function collectStatDeltas(
    participants: BattleParticipant[],
    id: string,
    stats: readonly StatKey[]
): Map<StatKey, StatDelta> {
    const out = new Map<StatKey, StatDelta>();

    for (const e of collectModifiers(participants, id, { stats }).entries) {
        if (!e.stat) continue;

        const d = out.get(e.stat) ?? { flat: 0, percent: 0 };

        d.flat += e.flat;
        d.percent += e.percent;

        if (e.atLeast !== undefined)
            d.atLeast = Math.max(d.atLeast ?? 0, e.atLeast);

        out.set(e.stat, d);
    }

    return out;
}

export function findFlags<F extends FlagKey>(
    participants: BattleParticipant[],
    id: string,
    flag: F,
    extra?: StaticEffect[]
): Extract<FlagEffect, { flag: F }>[] {
    return collectModifiers(participants, id, { flag }, extra).flags as Extract<
        FlagEffect,
        { flag: F }
    >[];
}

export function findFlagsMany<F extends FlagKey>(
    participants: BattleParticipant[],
    id: string,
    flags: readonly F[],
    extra?: StaticEffect[]
): { [K in F]: Extract<FlagEffect, { flag: K }>[] } {
    const found = collectModifiers(participants, id, { flags }, extra).flags;

    return Object.fromEntries(
        flags.map((flag) => [flag, found.filter((f) => f.flag === flag)])
    ) as { [K in F]: Extract<FlagEffect, { flag: K }>[] };
}

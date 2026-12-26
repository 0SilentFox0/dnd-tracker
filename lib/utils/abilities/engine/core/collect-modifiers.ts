import { installScaleModifiers } from './scales/reading';
import {
    type EntryMeta,
    matchesQuery,
    type ModifierContext,
    type ModifierEntry,
    modifierEntryOf,
    type ModifierQuery,
    targetOfQuery,
} from './modifier-entry';
import {
    findParticipant,
    isActive,
    isDormant,
    isEscaped,
    resolvedAbilitiesOf,
} from './participants';

import { textRef } from '@/lib/i18n/translate/text-ref';
import { abilityLabel } from '@/lib/utils/abilities/build/resolve';
import { staticEffectStrength } from '@/lib/utils/abilities/engine/core/formula/effect-strength';
import { legacyActiveEffectModifiers } from '@/lib/utils/abilities/engine/effects/legacy-active-effects';
import { liveActiveEffects } from '@/lib/utils/abilities/engine/effects/zone-effects';
import { hasCreatureTypeCondition } from '@/lib/utils/abilities/registry/condition-needs';
import { evaluateCondition } from '@/lib/utils/abilities/registry/conditions';
import type {
    AnyEffect,
    AttackKind,
    FlagEffect,
    FlagKey,
    StaticEffect,
    StatKey,
} from '@/lib/utils/abilities/schema';
import { isBakedStat } from '@/lib/utils/abilities/schema/kinds';
import { effectName } from '@/lib/utils/battle/common/terms';
import type { AbilityEvent, ResolvedAbility } from '@/types/abilities';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export type { ModifierEntry, ModifierQuery } from './modifier-entry';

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

interface ModifierScan extends ModifierContext {
    subject: BattleParticipant;
    result: ModifierResult;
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

    const scan: ModifierScan = {
        participants,
        subject,
        query,
        result,
        ...(readsScales(query) && { ownScales: true }),
    };

    // baked stats already hold their passives, but thresholds come and go with the scale
    addPassives(scan, 'stat' in query && isBakedStat(query.stat));

    addActiveEffects(scan, opts.suppressed);

    for (const effect of extra)
        addEffect(scan, effect, subject, {
            label: textRef('abilityText.thisAction'),
            sourceType: 'action',
        });

    return result;
}

const readsScales = (query: ModifierQuery): boolean =>
    'flags' in query
        ? query.flags.some((f) => f.startsWith('scale'))
        : 'flag' in query
          ? query.flag.startsWith('scale')
          : 'stat' in query && query.stat === 'scale';

function pushEntry(result: ModifierResult, entry: ModifierEntry): void {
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
}

function addEffect(
    scan: ModifierScan,
    effect: AnyEffect,
    owner: BattleParticipant,
    meta: EntryMeta
): void {
    const entry = modifierEntryOf(effect, owner, meta, scan);

    if (entry) pushEntry(scan.result, entry);
}

interface AuraEntries {
    entries: ModifierEntry[];
    strength: number;
}

/** Passive abilities of everyone in play; of the same aura only the strongest counts. */
function addPassives(scan: ModifierScan, thresholdsOnly: boolean): void {
    const { participants, subject, result } = scan;

    const auras = new Map<string, AuraEntries>();

    for (const source of participants) {
        if (source !== subject && !isActive(source)) continue;

        for (const ability of resolvedAbilitiesOf(source)) {
            if (thresholdsOnly && ability.source.type !== 'scale') continue;

            if (!passiveHolds(scan, source, ability)) continue;

            const aura = addPassive(scan, source, ability);

            if (aura.entries.length === 0) continue;

            const key = auraKey(ability);

            const kept = auras.get(key);

            if (!kept || aura.strength > kept.strength) auras.set(key, aura);
        }
    }

    for (const { entries } of auras.values())
        for (const entry of entries) pushEntry(result, entry);
}

function passiveHolds(
    { participants, query, ownScales }: ModifierScan,
    source: BattleParticipant,
    { trigger, effects, condition }: ResolvedAbility
): boolean {
    if (
        trigger.event !== 'passive' ||
        !effects.some((e) => matchesQuery(e, query))
    )
        return false;

    if (!condition) return true;

    const targetId = targetOfQuery(query);

    const event: AbilityEvent | null =
        'systemKind' in query && query.event
            ? query.event
            : hasCreatureTypeCondition(condition) && targetId
              ? {
                    type: 'spellCast' as const,
                    phase: 'before' as const,
                    actorId: source.basicInfo.id,
                    targetIds: [targetId],
                }
              : null;

    return evaluateCondition(condition, {
        owner: source,
        event,
        participants,
        ownScales,
    });
}

/** Adds the ability's own bonuses at once and returns the aura ones, which compete with other sources. */
function addPassive(
    scan: ModifierScan,
    source: BattleParticipant,
    ability: ResolvedAbility
): AuraEntries {
    const isSystemQuery = 'systemKind' in scan.query;

    const aura: AuraEntries = { entries: [], strength: 0 };

    for (const effect of ability.effects) {
        const { target } = effect as { target?: StaticEffect['target'] };

        if (!appliesTo(target, source, scan.subject)) continue;

        const entry = modifierEntryOf(
            effect,
            source,
            {
                label: abilityLabel(ability),
                sourceType: ability.source.type,
                icon: ability.source.icon,
                source: ability.source.label ?? ability.source.name,
                ...(isSystemQuery && {
                    ability: { key: ability.key, limits: ability.limits },
                }),
            },
            scan
        );

        if (!entry) continue;

        if (isSystemQuery || !isAuraTarget(target)) {
            pushEntry(scan.result, entry);
        } else {
            aura.entries.push(entry);
            aura.strength += staticEffectStrength(
                effect as StaticEffect,
                // scale changes compare as numbers, see `modifierEntryOf`
                'stat' in scan.query && scan.query.stat === 'scale'
                    ? undefined
                    : source
            );
        }
    }

    return aura;
}

function addActiveEffects(
    scan: ModifierScan,
    suppressed: ((effect: ActiveEffect) => boolean) | undefined
): void {
    const { participants, subject } = scan;

    for (const ae of liveActiveEffects(subject, participants)) {
        if (ae.suppressedUntil !== undefined || suppressed?.(ae)) continue;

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
            addEffect(scan, effect, owner, {
                label: effectName(ae),
                sourceType: 'effect',
                icon: ae.icon ?? ae.source?.icon,
                source: effectName(ae),
                ...(condition && { condition }),
            });
    }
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

installScaleModifiers({
    flags: (ps, id) =>
        collectModifiers(ps, id, {
            flags: ['scaleIgnore', 'scaleFloor', 'scaleChance'],
        }).flags,
    thresholds: (ps, id, scale) =>
        collectModifiers(ps, id, { stat: 'scale', scale }).entries.reduce(
            (sum, e) => (e.sourceType === 'scale' ? sum + e.flat : sum),
            0
        ),
});

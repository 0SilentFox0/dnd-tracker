import { CombatStatus } from '@/lib/constants/battle';
import { visibleScales } from '@/lib/utils/battle/view/redaction/scales';
import { clamp } from '@/lib/utils/common/clamp';
import { asRecord } from '@/lib/utils/common/records/json';
import type { RecoveryEvent, Scale } from '@/lib/utils/rules/scales/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { CharacterResources } from '@/types/characters/state';

export type { RecoveryEvent };

type Rules = Pick<Ruleset, 'scales'>;

/** The scales whose number a hero keeps between battles */
export const keptScales = (rules: Rules): Scale[] =>
    rules.scales.list.filter(
        (s) => s.enabled && s.keep === 'always' && s.appliesTo !== 'units'
    );

const ownScalesOf = (characteristics: unknown) =>
    asRecord(asRecord(asRecord(characteristics).ext).scales);

function startOf(scale: Scale, characteristics: unknown): number {
    const own = ownScalesOf(characteristics)[scale.id];

    return clamp(
        typeof own === 'number' && Number.isInteger(own) ? own : scale.start,
        scale.min,
        scale.max
    );
}

function recovered(
    value: number,
    scale: Scale,
    on: RecoveryEvent,
    times: number,
    start: number
): number {
    const steps = scale.recovery.filter((s) => s.on === on);

    let next = value;

    for (let i = 0; i < times; i++)
        for (const { to } of steps)
            next = clamp(
                to === 'start' ? start : next + to,
                scale.min,
                scale.max
            );

    return next;
}

const withValues = (
    r: CharacterResources,
    values: ReadonlyArray<readonly [string, number]>
): CharacterResources =>
    values.length
        ? { ...r, scales: { ...r.scales, ...Object.fromEntries(values) } }
        : r;

/** Recovery of the scales kept between battles, `times` steps at once; `characteristics` holds the hero's own starts */
export function recoverScales(
    r: CharacterResources,
    rules: Rules,
    on: RecoveryEvent,
    times = 1,
    characteristics?: unknown
): CharacterResources {
    if (r.dead || times <= 0) return r;

    return withValues(
        r,
        keptScales(rules).flatMap((scale) => {
            const start = startOf(scale, characteristics);

            const before = clamp(
                r.scales?.[scale.id] ?? start,
                scale.min,
                scale.max
            );

            const next = recovered(before, scale, on, times, start);

            return next === before ? [] : [[scale.id, next] as const];
        })
    );
}

/** What the sheet keeps of the scales when a battle ends; a number the hero never had and still has is not stored */
export function scalesAfterBattle(
    r: CharacterResources,
    p: BattleParticipant,
    rules: Rules,
    characteristics?: unknown
): CharacterResources {
    const dead = p.combatStats.status === CombatStatus.DEAD;

    return withValues(
        r,
        keptScales(rules).flatMap((scale) => {
            const state = p.battleData.scales?.[scale.id];

            if (!state) return [];

            const start = startOf(scale, characteristics);

            const value = dead
                ? state.value
                : recovered(state.value, scale, 'battleEnd', 1, start);

            const stored = r.scales?.[scale.id];

            return value === (stored ?? start)
                ? []
                : [[scale.id, value] as const];
        })
    );
}

/** A hero row as a player gets it: without the numbers of the scales only the DM sees */
export function hideScales<
    T extends { resources?: unknown; characteristics?: unknown },
>(row: T, rules: Ruleset): T {
    const cut = (value: unknown) => {
        const record = asRecord(value);

        const scales = record.scales as Parameters<typeof visibleScales>[0];

        if (!scales) return value;

        const shown = visibleScales(scales, rules, true);

        return shown === scales ? value : { ...record, scales: shown };
    };

    const resources = cut(row.resources);

    const ext = asRecord(row.characteristics).ext;

    const shownExt = ext === undefined ? ext : cut(ext);

    if (resources === row.resources && shownExt === ext) return row;

    return {
        ...row,
        ...(resources !== row.resources && { resources }),
        ...(shownExt !== ext && {
            characteristics: {
                ...asRecord(row.characteristics),
                ext: shownExt,
            },
        }),
    };
}

/** A player never writes the start of a scale: `next` keeps what `stored` had */
export function keepOwnScales<T>(next: T, stored: unknown): T {
    const kept = asRecord(asRecord(stored).ext).scales;

    const record = asRecord(next);

    const { scales: given, ...ext } = asRecord(record.ext);

    if (given === undefined && kept === undefined) return next;

    return {
        ...record,
        ext: { ...ext, ...(kept !== undefined && { scales: kept }) },
    } as T;
}

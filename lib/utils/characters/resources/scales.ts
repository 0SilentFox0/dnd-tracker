import { CombatStatus } from '@/lib/constants/battle';
import {
    shownScaleIds,
    visibleScales,
} from '@/lib/utils/battle/view/redaction/scales';
import { clamp } from '@/lib/utils/common/clamp';
import { isRecord } from '@/lib/utils/common/records/is-record';
import { asRecord } from '@/lib/utils/common/records/json';
import { ownStart } from '@/lib/utils/rules/scales/own-start';
import { takenOver } from '@/lib/utils/rules/scales/ready/takeover';
import type { RecoveryEvent, Scale } from '@/lib/utils/rules/scales/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import {
    getAtPath,
    omitAtPath,
    setAtPath,
    STORED_COLUMN_ENTRIES,
} from '@/lib/utils/rules/systems/columns/stored-columns';
import type { BattleParticipant } from '@/types/battle';
import type { CharacterResources } from '@/types/characters/state';

export type { RecoveryEvent };

type Rules = Pick<Ruleset, 'scales'>;

/** The scales whose number a hero keeps between battles */
export const keptScales = (rules: Rules): Scale[] =>
    rules.scales.list.filter(
        (s) => s.enabled && s.keep === 'always' && s.appliesTo !== 'units'
    );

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
            const start = ownStart(scale, characteristics);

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

            const start = ownStart(scale, characteristics);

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

const columnsAt = (path: readonly string[]) =>
    STORED_COLUMN_ENTRIES.filter(
        (e) => e.path.join('.') === path.join('.')
    ).map((e) => e.column);

/** The places a replaced module kept the own start of the scales this side does not see */
function hiddenLegacy<T extends object>(row: T, rules: Ruleset): T {
    const record = row as Record<string, unknown>;

    const held = takenOver().filter(
        ({ names: { storedPath } }) =>
            getAtPath(record.characteristics, storedPath) !== undefined ||
            columnsAt(storedPath).some((column) => column in record)
    );

    if (held.length === 0) return row;

    const shown = shownScaleIds(rules, true);

    return held
        .filter(({ scale }) => !shown.has(scale))
        .reduce((out, { names: { storedPath } }) => {
            const flat = columnsAt(storedPath).reduce(
                (acc, column) => omitAtPath(acc, [column]),
                out
            );

            const { characteristics } = flat;

            return getAtPath(characteristics, storedPath) === undefined
                ? flat
                : {
                      ...flat,
                      characteristics: omitAtPath(
                          asRecord(characteristics),
                          storedPath
                      ),
                  };
        }, record) as T;
}

/** A hero row as a player gets it: without the numbers of the scales only the DM sees */
export function hideScales<
    T extends { resources?: unknown; characteristics?: unknown },
>(row: T, rules: Ruleset): T {
    const cut = (value: unknown) => {
        if (!isRecord(value) || !value.scales) return value;

        const scales = value.scales as Parameters<typeof visibleScales>[0];

        const shown = visibleScales(scales, rules, true);

        return shown === scales ? value : { ...value, scales: shown };
    };

    const resources = cut(row.resources);

    const ext = asRecord(row.characteristics).ext;

    const shownExt = cut(ext);

    const own =
        resources === row.resources && shownExt === ext
            ? row
            : {
                  ...row,
                  ...(resources !== row.resources && { resources }),
                  ...(shownExt !== ext && {
                      characteristics: {
                          ...asRecord(row.characteristics),
                          ext: shownExt,
                      },
                  }),
              };

    return hiddenLegacy(own, rules);
}

/** A player never writes the start of a scale: `next` keeps what `stored` had */
export function keepOwnScales<T>(next: T, stored: unknown): T {
    return takenOver().reduce(
        (out, { names }) => keepLegacyStart(out, stored, names.storedPath),
        keepScaleStarts(next, stored)
    );
}

function keepScaleStarts<T>(next: T, stored: unknown): T {
    const kept = asRecord(asRecord(stored).ext).scales;

    const record = asRecord(next);

    const { scales: given, ...ext } = asRecord(record.ext);

    if (given === undefined && kept === undefined) return next;

    return {
        ...record,
        ext: { ...ext, ...(kept !== undefined && { scales: kept }) },
    } as T;
}

/** The same for the place a replaced module kept it */
function keepLegacyStart<T>(
    next: T,
    stored: unknown,
    path: readonly string[]
): T {
    const kept = getAtPath(stored, path);

    if (getAtPath(next, path) === kept) return next;

    return (
        kept === undefined
            ? omitAtPath(asRecord(next), path)
            : setAtPath(next, path, kept)
    ) as T;
}

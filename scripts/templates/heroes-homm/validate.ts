import type { Pack, PackRow } from '../lib/pack';
import type { PackIssue } from '../systems/types';

import type { Ability } from '@/lib/utils/abilities/schema';
import type { PackKind } from '@/lib/utils/templates/manifest';

const MIN_APPEARANCE = 80;

const MIN_SET_SIZE = 3;

const TIERS = [1, 2, 3, 4, 5, 6, 7];

const UNITS_PER_TIER = 3;

type Report = (kind: PackKind, row: PackRow, message: string) => PackIssue;

const issue: Report = (kind, row, message) => ({
    level: 'error',
    kind,
    slug: row.slug,
    message: `${kind} "${row.slug}": ${message}`,
});

const textOf = (value: unknown) =>
    typeof value === 'string' ? value.trim() : '';

const listOf = <T>(value: unknown) => (Array.isArray(value) ? value : []) as T[];

const repeated = <T>(values: T[]) =>
    values.filter((value, i) => values.indexOf(value) !== i);

function textIssues(pack: Pack): PackIssue[] {
    const described = ['spells', 'skills', 'artifacts', 'artifact-sets'] as const;

    const pictured = ['spells', 'skills'] as const;

    return [
        ...described.flatMap((kind) =>
            (pack.rows[kind] ?? [])
                .filter((row) => !textOf(row.description))
                .map((row) => issue(kind, row, 'empty description'))
        ),
        ...pictured.flatMap((kind) =>
            (pack.rows[kind] ?? [])
                .filter(
                    (row) =>
                        textOf(row.appearanceDescription).length <
                        MIN_APPEARANCE
                )
                .map((row) =>
                    issue(
                        kind,
                        row,
                        `appearanceDescription is shorter than ${MIN_APPEARANCE} characters`
                    )
                )
        ),
    ];
}

function raceIssues(row: PackRow): string[] {
    const passive = (row.passiveAbility ?? {}) as Record<string, unknown>;

    const traits = listOf<Ability>(row.abilities).filter(
        ({ id }) => id !== `${row.slug}-stats`
    );

    const branches = listOf<string>(row.availableSkills);

    return [
        ...['name', 'description']
            .filter((field) => !textOf(passive[field]))
            .map((field) => `empty passiveAbility.${field}`),
        ...(textOf(passive.appearanceDescription).length < MIN_APPEARANCE
            ? [
                  `passiveAbility.appearanceDescription is shorter than ${MIN_APPEARANCE} characters`,
              ]
            : []),
        ...(traits.length === 0 ? ['no racial trait in abilities'] : []),
        ...(branches.length === 0 ? ['empty availableSkills'] : []),
        ...repeated(branches).map((name) => `branch "${name}" repeats`),
    ];
}

function unitIssues(row: PackRow): string[] {
    const abilities = listOf<Ability>(row.abilities);

    const attacks = listOf<{ maxTargets?: number }>(row.attacks);

    const hasFalloff = abilities.some(({ effects }) =>
        effects?.some(
            (e) => e.kind === 'flag' && e.flag === 'multiTargetFalloff'
        )
    );

    return [
        ...(TIERS.includes(Number(row.level))
            ? []
            : [`tier ${String(row.level)} is outside 1-7`]),
        ...(attacks.length === 0 ? ['no attacks'] : []),
        ...repeated(abilities.map(({ id }) => id)).map(
            (id) => `ability id "${id}" repeats`
        ),
        ...(!hasFalloff && attacks.some((a) => (a.maxTargets ?? 1) > 1)
            ? ['a multi-target attack needs the multiTargetFalloff flag']
            : []),
    ];
}

/** Every race with units has a base, an upgrade and an alternative on each tier. */
function rosterIssues(pack: Pack): PackIssue[] {
    const units = pack.rows.units ?? [];

    return (pack.rows.races ?? []).flatMap((race) => {
        const own = units.filter((unit) => unit.raceId === race.name);

        return own.length === 0
            ? []
            : TIERS.flatMap((tier) => {
                  const count = own.filter((u) => u.level === tier).length;

                  return count === UNITS_PER_TIER
                      ? []
                      : [
                            issue(
                                'races',
                                race,
                                `tier ${tier} has ${count} units, not ${UNITS_PER_TIER}`
                            ),
                        ];
              });
    });
}

function setIssues(pack: Pack): PackIssue[] {
    return (pack.rows['artifact-sets'] ?? []).flatMap((set) => {
        const pieces = (pack.rows.artifacts ?? []).filter(
            ({ setId }) => setId === set.name
        );

        return [
            ...(pieces.length < MIN_SET_SIZE
                ? [`${pieces.length} artifacts, fewer than ${MIN_SET_SIZE}`]
                : []),
            ...repeated(pieces.map(({ slot }) => slot)).map(
                (slot) => `slot "${String(slot)}" repeats`
            ),
        ].map((message) => issue('artifact-sets', set, message));
    });
}

/** What the schemas cannot see: texts, the unit roster of a race, the make-up of a set. */
export function heroesContentIssues(pack: Pack): PackIssue[] {
    return [
        ...textIssues(pack),
        ...(pack.rows.races ?? []).flatMap((row) =>
            raceIssues(row).map((message) => issue('races', row, message))
        ),
        ...(pack.rows.units ?? []).flatMap((row) =>
            unitIssues(row).map((message) => issue('units', row, message))
        ),
        ...rosterIssues(pack),
        ...setIssues(pack),
    ];
}

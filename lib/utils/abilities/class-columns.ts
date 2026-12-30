import type { ErrorParams } from '@/lib/constants/api-errors';
import type { Ability } from '@/lib/utils/abilities/schema';
import { type AnyEffect } from '@/lib/utils/abilities/schema';
import { checkBranches } from '@/lib/utils/abilities/schema/effects/nested-effects';
import type { OwnerColumn } from '@/types/characters/hero-classes';

type Path = (string | number)[];

export interface ColumnRef {
    path: Path;
    key: string;
    kind: 'scale' | 'pool';
}

export const FLAT_KEYS = ['flat', 'percent'] as const;

export const AMOUNT_KEYS = [
    'amount',
    'damagePerRound',
    'healPerRound',
] as const;

export const CLASS_REF_OUTSIDE = 'abilities.validation.classRefOutside';

export const isScaleRef = (v: unknown): v is { scale: string } =>
    !!v &&
    typeof v === 'object' &&
    typeof (v as { scale?: unknown }).scale === 'string';

function effectRefs(e: AnyEffect, path: Path): ColumnRef[] {
    if (e.kind === 'randomOf')
        return e.options.flatMap((o, i) =>
            effectRefs(o, [...path, 'options', i])
        );

    if (e.kind === 'when')
        return [
            ...e.then.flatMap((o, i) => effectRefs(o, [...path, 'then', i])),
            ...(e.else ?? []).flatMap((o, i) =>
                effectRefs(o, [...path, 'else', i])
            ),
        ];

    if (e.kind === 'check')
        return [
            ...keyRefs(e, ['bonus', 'atLeast'], path),
            ...checkBranches(e).flatMap(({ key, effects }) =>
                effects.flatMap((o, i) => effectRefs(o, [...path, key, i]))
            ),
        ];

    return keyRefs(e, [...FLAT_KEYS, ...AMOUNT_KEYS], path);
}

function keyRefs(e: AnyEffect, keys: readonly string[], path: Path): ColumnRef[] {
    const record = e as Record<string, unknown>;

    return keys.flatMap((k) => {
        const v = record[k];

        return isScaleRef(v)
            ? [{ path: [...path, k], key: v.scale, kind: 'scale' as const }]
            : [];
    });
}

export function abilityColumnRefs(a: Ability): ColumnRef[] {
    const refs = a.effects.flatMap((e, i) => effectRefs(e, ['effects', i]));

    const uses = a.limits?.perRest?.uses;

    if (isScaleRef(uses))
        refs.push({
            path: ['limits', 'perRest', 'uses'],
            key: uses.scale,
            kind: 'scale',
        });

    if (a.limits?.pool)
        refs.push({
            path: ['limits', 'pool', 'key'],
            key: a.limits.pool.key,
            kind: 'pool',
        });

    return refs;
}

const withNames = (v: unknown, names: Map<string, string>): unknown => {
    if (Array.isArray(v)) return v.map((item) => withNames(item, names));

    if (!v || typeof v !== 'object') return v;

    return Object.fromEntries(
        Object.entries(v).map(([k, value]) => [
            k,
            k === 'scale' && typeof value === 'string'
                ? (names.get(value) ?? value)
                : withNames(value, names),
        ])
    );
};

/** For descriptions only: scale references read by column name, not id. */
export const withColumnNames = (
    ability: Ability,
    columns: readonly OwnerColumn[] = []
): Ability =>
    withNames(
        ability,
        new Map(columns.map((c) => [c.key, c.label]))
    ) as Ability;

export function columnRefIssues(
    abilities: readonly Ability[],
    columns: readonly OwnerColumn[] | null
): { path: Path; message: string; params?: ErrorParams }[] {
    return abilities.flatMap((a, i) =>
        abilityColumnRefs(a).flatMap((ref) => {
            const path = [i, ...ref.path];

            if (!columns) return [{ path, message: CLASS_REF_OUTSIDE }];

            const column = columns.find((c) => c.key === ref.key);

            if (!column)
                return [
                    {
                        path,
                        message: 'abilities.validation.columnMissing',
                        params: { key: ref.key },
                    },
                ];

            return ref.kind === 'pool' && !column.pool
                ? [
                      {
                          path,
                          message: 'abilities.validation.columnNotPool',
                          params: { label: column.label },
                      },
                  ]
                : [];
        })
    );
}

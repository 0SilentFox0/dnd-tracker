import { isRecord } from '@/lib/utils/common/records/is-record';
import { fromJson } from '@/lib/utils/common/records/json';
import {
    keptAbilities,
    upgradeLegacyScales,
} from '@/lib/utils/systems-kit/ability-sources';
import { CHOICE_KINDS } from '@/systems/d20/constants/choices';
import type { Choice, ChoiceOption } from '@/systems/d20/types/choices';
import type { ClassFeature } from '@/systems/d20/types/classes';
import type { Ability } from '@/types/abilities';

const KINDS = new Set<string>(CHOICE_KINDS);

function readOption(raw: unknown): ChoiceOption[] {
    if (
        !isRecord(raw) ||
        typeof raw.id !== 'string' ||
        typeof raw.name !== 'string'
    )
        return [];

    return [
        {
            ...fromJson<ChoiceOption>(raw),
            abilities: Array.isArray(raw.abilities)
                ? (upgradeLegacyScales(raw.abilities) as Ability[])
                : [],
        },
    ];
}

export function readChoices(raw: unknown): Choice[] {
    if (!Array.isArray(raw)) return [];

    return raw.flatMap((c): Choice[] => {
        if (
            !isRecord(c) ||
            typeof c.id !== 'string' ||
            typeof c.label !== 'string' ||
            typeof c.kind !== 'string' ||
            !KINDS.has(c.kind)
        )
            return [];

        const level = typeof c.level === 'number' ? c.level : 1;

        const count =
            typeof c.count === 'number' ||
            (isRecord(c.count) && typeof c.count.scale === 'string')
                ? c.count
                : 1;

        return [
            {
                ...fromJson<Choice>(c),
                level,
                count: count as Choice['count'],
                ...(Array.isArray(c.options) && {
                    options: c.options.flatMap(readOption),
                }),
            },
        ];
    });
}

export function choiceSpellIds(
    choices: readonly Choice[] | undefined
): string[] | undefined {
    if (!choices) return undefined;

    return [
        ...new Set(
            choices.flatMap((c) =>
                (c.options ?? []).flatMap((o) =>
                    (o.spells ?? []).map((s) => s.spellId)
                )
            )
        ),
    ];
}

export const hasSpellChoice = (
    lists: readonly (readonly Choice[] | undefined)[]
): boolean => lists.some((choices) => choices?.some((c) => c.kind === 'spell'));

/** `keepBroken` is for an editor: an ability it is not given is dropped by its save */
export function readChoiceList(
    raw: unknown,
    { keepBroken = false }: { keepBroken?: boolean } = {}
): Choice[] {
    return readChoices(raw).map((c) =>
        c.options
            ? {
                  ...c,
                  options: c.options.map((o) => ({
                      ...o,
                      abilities: keptAbilities(
                          `choice-option@${c.id}.${o.id}`,
                          o.abilities,
                          keepBroken
                      ),
                  })),
              }
            : c
    );
}

export function classFeatureAbilities(
    features: unknown,
    { keepBroken = false }: { keepBroken?: boolean } = {}
): ClassFeature[] {
    if (!Array.isArray(features)) return [];

    return features.flatMap((f): ClassFeature[] => {
        if (!f || typeof f !== 'object') return [];

        const { level, abilities, choices, description } = f as {
            level?: unknown;
            abilities?: unknown;
            choices?: unknown;
            description?: unknown;
        };

        if (
            typeof level !== 'number' ||
            !Number.isInteger(level) ||
            level < 1 ||
            level > 20
        )
            return [];

        const list = readChoiceList(choices, { keepBroken });

        return [
            {
                level,
                ...(typeof description === 'string' && { description }),
                abilities: keptAbilities(
                    `class-feature@${level}`,
                    abilities,
                    keepBroken
                ),
                ...(list.length > 0 && { choices: list }),
            },
        ];
    });
}

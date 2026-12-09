import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import { MONSTER_SENSE_KEYS } from '@/lib/constants/monster';
import { AbilitySchema } from '@/lib/utils/abilities/schema';
import { type AbilityFlowSummary, seg } from '@/lib/utils/abilities/segments';
import { summarizeAbility } from '@/lib/utils/abilities/summary';
import { getAbilityModifier } from '@/lib/utils/common/calculations';
import { type UnitCardModel, unitCardModel } from '@/lib/utils/units/card-model';
import type { Unit, UnitSenseKind, UnitStatblock } from '@/types/units';

export type MovementKey = 'fly' | 'swim' | 'climb' | 'burrow';

const MOVEMENT_KEYS: readonly MovementKey[] = ['fly', 'swim', 'climb', 'burrow'];

const LEGENDARY_LIMIT_KEY = 'summary.limits.legendary';

export function statblockSenses(block: UnitStatblock): {
    list: Array<{ key: UnitSenseKind; value: number }>;
    passivePerception: number | null;
} {
    return {
        list: MONSTER_SENSE_KEYS.flatMap((key) => {
            const value = block.senses?.[key];

            return value === undefined ? [] : [{ key, value }];
        }),
        passivePerception: block.senses?.passivePerception ?? null,
    };
}

export function statblockMovement(block: UnitStatblock): {
    list: Array<{ key: MovementKey; value: number }>;
    hover: boolean;
} {
    return {
        list: MOVEMENT_KEYS.flatMap((key) => {
            const value = block.movement?.[key];

            return value === undefined ? [] : [{ key, value }];
        }),
        hover: !!block.movement?.hover,
    };
}

export interface UnitTraitLine {
    id: string;
    name: string;
    summary: AbilityFlowSummary;
    legendaryCost: number | null;
}

export interface UnitPageModel {
    card: UnitCardModel;
    alignment: string | null;
    facts: {
        saves: Array<{ key: AbilityKey; mod: number }>;
        senses: ReturnType<typeof statblockSenses>;
        movement: ReturnType<typeof statblockMovement>;
        languages: string | null;
        telepathy: number | null;
        immunities: string[];
    };
    traits: UnitTraitLine[];
    legendary: {
        actions: number;
        resistances: number;
        lines: UnitTraitLine[];
    } | null;
    magic: {
        dc: number | null;
        attackBonus: number | null;
        spellIds: string[];
        uses: Record<string, number>;
    } | null;
}

function traitLines(unit: Unit): UnitTraitLine[] {
    if (!unit.abilities)
        return (unit.abilitySummary ?? []).map((summary, i) => ({
            id: String(i),
            name: '',
            summary,
            legendaryCost: null,
        }));

    return unit.abilities.flatMap((a) => {
        if (!AbilitySchema.safeParse(a).success) return [];

        const summary = summarizeAbility(a);

        const legendaryCost = a.limits?.legendaryCost ?? null;

        return [
            {
                id: a.id,
                name: a.name,
                legendaryCost,
                summary: {
                    ...summary,
                    when: summary.when.length
                        ? summary.when
                        : [seg('triggers.passive.label')],
                    limits: summary.limits.filter(
                        (s) => s.key !== LEGENDARY_LIMIT_KEY
                    ),
                },
            },
        ];
    });
}

function magicOf(unit: Unit): UnitPageModel['magic'] {
    const spellcasting = unit.spellcasting;

    const spellIds = [
        ...new Set([
            ...(spellcasting?.spells ?? []).map((s) => s.spellId),
            ...(unit.knownSpells ?? []),
        ]),
    ];

    const dc = spellcasting?.dc ?? null;

    const attackBonus = spellcasting?.attackBonus ?? null;

    if (!spellIds.length && dc === null && attackBonus === null) return null;

    const uses: Record<string, number> = {};

    for (const s of spellcasting?.spells ?? [])
        if (s.perBattle) uses[s.spellId] = s.perBattle;

    return { dc, attackBonus, spellIds, uses };
}

export function unitPageModel(unit: Unit): UnitPageModel {
    const card = unitCardModel(unit);

    const block = unit.statblock;

    const lines = traitLines(unit);

    const legendaryLines = lines.filter((l) => l.legendaryCost !== null);

    const actions = unit.legendaryActions ?? 0;

    const resistances = unit.legendaryResistances ?? 0;

    return {
        card,
        alignment: block?.alignment ?? null,
        facts: {
            saves: ABILITY_KEYS.filter((k) =>
                unit.saveProficiencies?.includes(k)
            ).map((key) => ({
                key,
                mod: getAbilityModifier(unit[key]) + unit.proficiencyBonus,
            })),
            senses: block
                ? statblockSenses(block)
                : { list: [], passivePerception: null },
            movement: block
                ? statblockMovement(block)
                : { list: [], hover: false },
            languages: block?.languages || null,
            telepathy: block?.telepathy ?? null,
            immunities: card.facts.immunities,
        },
        traits: lines.filter((l) => l.legendaryCost === null),
        legendary:
            actions > 0 || resistances > 0
                ? { actions, resistances, lines: legendaryLines }
                : null,
        magic: magicOf(unit),
    };
}

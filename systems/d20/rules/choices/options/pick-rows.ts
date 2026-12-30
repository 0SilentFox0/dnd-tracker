import { featSpellList } from './feat-spell-list';

import {
    ABILITY_KEYS,
    ABILITY_SCORE_CAP,
    type AbilityKey,
} from '@/lib/constants/abilities';
import { type SkillKey } from '@/lib/utils/rules/systems/skill-keys';
import { D20_SKILL_KEYS } from '@/systems/d20/constants/skills';
import {
    isUnmet,
    type Requirement,
    requirementsOf,
} from '@/systems/d20/rules/choices/options/requirements';
import type {
    Choice,
    ChoiceOption,
    FeatData,
} from '@/systems/d20/types/choices';
import type { ClassColumn } from '@/systems/d20/types/classes';
import type { ChoicePick } from '@/types/characters/picks';
import type { SpellRef } from '@/types/content/spells';

/** What the pickers of a choice know about the hero and the campaign */
export interface PickerContext {
    level: number;
    totalLevel: number;
    columns?: readonly ClassColumn[];
    maxSlotLevel: number;
    feats: FeatData[];
    featsById: Readonly<Record<string, FeatData>>;
    spells: SpellRef[];
    proficient: ReadonlySet<SkillKey>;
    skillCounts?: ReadonlyMap<SkillKey, number>;
    scores: Record<AbilityKey, number>;
    scoreAfter?: Record<AbilityKey, number>;
    featCounts?: ReadonlyMap<string, number>;
}

/** The same list comes back when there is no room for one more */
export function togglePick(
    value: ChoicePick[],
    id: string,
    target: number
): ChoicePick[] {
    if (value.some((p) => p.id === id)) return value.filter((p) => p.id !== id);

    if (target === 1) return [{ id }];

    return value.length < target ? [...value, { id }] : value;
}

export function isKnownPick(
    choice: Choice,
    { id }: ChoicePick,
    ctx: Pick<PickerContext, 'featsById' | 'spells'>
): boolean {
    const isOption = () => !!choice.options?.some((o) => o.id === id);

    if (choice.kind === 'option') return isOption();

    if (choice.kind === 'feat') return !!ctx.featsById[id] || isOption();

    if (choice.kind === 'spell') return ctx.spells.some((s) => s.id === id);

    return true;
}

interface PickRow {
    requirements: Requirement[];
    available: boolean;
}

export interface OptionRow extends PickRow {
    option: ChoiceOption;
}

const NO_SCORES = Object.fromEntries(ABILITY_KEYS.map((k) => [k, 0])) as Record<
    AbilityKey,
    number
>;

export function optionRows(
    choice: Choice,
    value: readonly ChoicePick[],
    level: number
): OptionRow[] {
    const picked = new Set(value.map((p) => p.id));

    return (choice.options ?? []).map((option) => {
        const requirements = requirementsOf(option, {
            totalLevel: level,
            level,
            scores: NO_SCORES,
            picked,
        });

        return {
            option,
            requirements,
            available: !requirements.some(isUnmet),
        };
    });
}

export interface FeatRow extends PickRow {
    feat: FeatData;
    /** names the spell list when two feats share one name */
    title: string;
    list: string | null;
    pick?: ChoicePick;
    /** a feat that does not repeat is already taken elsewhere */
    taken: boolean;
}

export function featRows(
    choice: Choice,
    value: readonly ChoicePick[],
    ctx: Pick<PickerContext, 'feats' | 'totalLevel' | 'scores' | 'featCounts'>
): FeatRow[] {
    const feats = ctx.feats.filter((f) =>
        (choice.featTypes ?? []).includes(f.type)
    );

    return feats.map((feat) => {
        const requirements = requirementsOf(feat, {
            totalLevel: ctx.totalLevel,
            level: ctx.totalLevel,
            scores: ctx.scores,
        });

        const pick = value.find((p) => p.id === feat.id);

        const taken =
            !feat.repeatable &&
            !pick &&
            (ctx.featCounts?.get(feat.id) ?? 0) > 0;

        const list = featSpellList(feat);

        const isNamesake = feats.some(
            (o) => o !== feat && o.name === feat.name
        );

        return {
            feat,
            title: list && isNamesake ? `${feat.name} (${list})` : feat.name,
            list,
            pick,
            taken,
            requirements,
            available: !requirements.some(isUnmet) && !taken,
        };
    });
}

export interface SkillRow {
    skill: SkillKey;
    available: boolean;
    /** another source already gives it, so this pick would add nothing */
    owned: boolean;
}

export function skillRows(
    choice: Choice,
    value: readonly ChoicePick[],
    {
        proficient,
        skillCounts,
    }: Pick<PickerContext, 'proficient' | 'skillCounts'>
): SkillRow[] {
    const isExpertise = choice.kind === 'expertise';

    return (choice.skills?.length ? choice.skills : D20_SKILL_KEYS).map(
        (skill) => {
            const picked = value.some((p) => p.id === skill);

            const known = proficient.has(skill);

            return {
                skill,
                available: !isExpertise || known || picked,
                owned:
                    !isExpertise &&
                    (picked ? (skillCounts?.get(skill) ?? 0) > 1 : known),
            };
        }
    );
}

export interface SpellPool {
    spells: SpellRef[];
    levels: number[];
    lists: string[];
}

export function spellPool(
    choice: Choice,
    ctx: Pick<PickerContext, 'spells' | 'maxSlotLevel'>
): SpellPool | null {
    const rule = choice.spells;

    if (!rule) return null;

    const { lists, minLevel } = rule;

    const max = rule.maxLevel === 'slots' ? ctx.maxSlotLevel : rule.maxLevel;

    return {
        lists,
        spells: ctx.spells.filter(
            (s) =>
                s.level >= minLevel &&
                s.level <= max &&
                (lists.length === 0 || s.lists.some((l) => lists.includes(l)))
        ),
        levels: Array.from(
            { length: Math.max(0, max - minLevel + 1) },
            (_, i) => minLevel + i
        ),
    };
}

export interface AbilityRow {
    ability: AbilityKey;
    /** points of this choice */
    added: number;
    before: number;
    after: number;
    atMax: boolean;
    canAdd: boolean;
}

export interface AbilityRaise {
    points: number;
    left: number;
    max: number;
    maxPerAbility?: number;
    rows: AbilityRow[];
}

export function abilityRaise(
    choice: Choice,
    value: readonly ChoicePick[],
    { scores, scoreAfter }: Pick<PickerContext, 'scores' | 'scoreAfter'>
): AbilityRaise {
    const { points = 1, max = ABILITY_SCORE_CAP, maxPerAbility } = choice;

    const left = Math.max(0, points - value.length);

    const allowed = choice.abilities?.length ? choice.abilities : ABILITY_KEYS;

    return {
        points,
        left,
        max,
        maxPerAbility,
        rows: allowed.map((ability) => {
            const added = value.filter((p) => p.id === ability).length;

            const after = scoreAfter?.[ability] ?? scores[ability] + added;

            const atMax = after >= max;

            const isFull =
                maxPerAbility !== undefined && added >= maxPerAbility;

            return {
                ability,
                added,
                before: after - added,
                after,
                atMax,
                canAdd: left > 0 && !atMax && !isFull,
            };
        }),
    };
}

export function withoutLastPick(
    value: readonly ChoicePick[],
    id: string
): ChoicePick[] {
    const last = value.map((p) => p.id).lastIndexOf(id);

    return value.filter((_, i) => i !== last);
}

/** Every way to split the points between the abilities, the largest raise first: 3 points up to 2 each are [2, 1] and [1, 1, 1] */
export function pointSplits(
    points: number,
    { most, abilities }: { most: number; abilities: number }
): number[][] {
    if (points === 0) return [[]];

    if (abilities === 0) return [];

    return Array.from(
        { length: Math.min(points, most) },
        (_, i) => Math.min(points, most) - i
    ).flatMap((part) =>
        pointSplits(points - part, {
            most: part,
            abilities: abilities - 1,
        }).map((rest) => [part, ...rest])
    );
}

import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import type { ChoiceRefsView } from '@/systems/d20/hooks/hero';
import {
    abilityPicksOf,
    abilityScoreDelta,
} from '@/systems/d20/rules/choices/ability';
import type { ChoiceHero } from '@/systems/d20/rules/choices/hero';
import type { PickerContext } from '@/systems/d20/rules/choices/options/pick-rows';
import {
    countFeats,
    countSkills,
    grantedSkills,
    skillFlags,
    visitPicks,
} from '@/systems/d20/rules/choices/walk';
import type { WizardStep } from '@/systems/d20/rules/choices/wizard';
import { maxSlotLevelFor } from '@/systems/d20/rules/hero/class-slots';
import type { ChoiceIssue, ChoicesState } from '@/systems/d20/types/choices';
import type {
    CharacterClassEntry,
    GameClassData,
} from '@/systems/d20/types/classes';

export const issueFor = (issues: ChoiceIssue[] | undefined, path: string) =>
    issues?.find(
        (i) =>
            typeof i.path === 'string' &&
            (i.path === path || i.path.startsWith(`${path}.`))
    )?.message;

export type PickerBase = Omit<
    PickerContext,
    'level' | 'columns' | 'maxSlotLevel'
>;

export function pickerBase(
    data: ChoicesState,
    refs: ChoiceRefsView,
    hero: ChoiceHero,
    saved?: ChoicesState
): PickerBase {
    const heroCtx = { level: hero.level, classMode: hero.classMode };

    const visits = visitPicks(data, refs, heroCtx);

    const delta = abilityScoreDelta(
        saved ? abilityPicksOf(visitPicks(saved, refs, heroCtx)) : [],
        abilityPicksOf(visits)
    );

    return {
        totalLevel: hero.level,
        feats: refs.feats,
        featsById: refs.featsById,
        spells: refs.spells,
        proficient: new Set([
            ...grantedSkills(data, refs, visits),
            ...skillFlags(hero.skills),
        ]),
        skillCounts: countSkills(data, refs, visits),
        scores: hero.scores,
        scoreAfter: Object.fromEntries(
            ABILITY_KEYS.map((k) => [k, hero.scores[k] + (delta[k] ?? 0)])
        ) as Record<AbilityKey, number>,
        featCounts: countFeats(visits, data, hero.classMode, refs),
    };
}

export function classPickerContext(
    base: PickerBase,
    cls: GameClassData,
    entry: CharacterClassEntry
): PickerContext {
    const subclass =
        cls.subclasses.find((s) => s.id === entry.subclassId) ?? null;

    return {
        ...base,
        level: entry.level,
        columns: cls.columns ?? [],
        maxSlotLevel: maxSlotLevelFor({ ...entry, class: cls, subclass }),
    };
}

export function pickerContextFor(
    base: PickerBase,
    step: WizardStep,
    data: ChoicesState,
    refs: ChoiceRefsView,
    heroLevel: number
): PickerContext {
    const entry = step.classId
        ? data.classes.find((e) => e.classId === step.classId)
        : undefined;

    const cls = entry && refs.classesById[entry.classId];

    return entry && cls
        ? classPickerContext(base, cls, entry)
        : { ...base, level: heroLevel, maxSlotLevel: 0 };
}

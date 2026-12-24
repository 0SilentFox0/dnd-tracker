import { useCallback, useMemo, useState } from 'react';
import { useLocale } from 'next-intl';

import { emptyDraft, type RollKey, scoresOf } from './draft-form-helpers';
import { useAbilityMethod } from '@/lib/hooks/characters/useAbilityMethod';
import { useDraftAi } from './useDraftAi';
import { usePlayerDraftGenerate } from './usePlayerDraftGenerate';
import { usePlayerDraftSubmit } from './usePlayerDraftSubmit';
import { useRollReveal } from '@/lib/hooks/characters/useRollReveal';

import { useClassMode } from '@/systems/d20/hooks/classes';
import { useRaces } from '@/lib/hooks/races';
import type { Locale } from '@/lib/i18n/config';
import {
    draftChoicesState,
    stateDraftChoices,
} from '@/lib/utils/characters/choices/picks';
import { classModeOf } from '@/systems/d20/rules/classes/lookup';
import {
    recommendedPriority,
    rerecommendScores,
} from '@/lib/utils/characters/generate';
import type { SkillKey } from '@/lib/utils/rules/systems/skill-keys';
import type { DraftInput } from '@/types/characters';
import type { ChoicesState } from '@/types/choices';

export type { RollKey };

export interface PlayerDraftFormOptions {
    campaignId: string;
    characterId?: string;
    initial?: 'generate' | DraftInput;
}

export function usePlayerDraftForm({
    campaignId,
    characterId,
    initial,
}: PlayerDraftFormOptions) {
    const locale = useLocale() as Locale;

    const { data: raceList } = useRaces(campaignId);

    const classMode = useClassMode(campaignId);

    const classBased = classModeOf(classMode.enabled, classMode.classes.length);

    const raceNames = useMemo(
        () => (raceList ?? []).map((r) => r.name),
        [raceList]
    );

    const [values, setValues] = useState<DraftInput>(
        typeof initial === 'object' ? initial : emptyDraft(locale)
    );

    const reveal = useRollReveal<RollKey>();

    const { start } = reveal;

    const set = useCallback(
        <K extends keyof DraftInput>(key: K, value: DraftInput[K]) =>
            setValues((prev) => ({ ...prev, [key]: value })),
        []
    );

    const priorityOf = useCallback(
        (v: DraftInput, classId = v.classId) =>
            recommendedPriority({
                cls: classBased
                    ? classMode.classes.find((c) => c.id === classId)
                    : undefined,
                archetype: v.archetype,
            }),
        [classBased, classMode.classes]
    );

    const abilityMethod = useAbilityMethod({
        scores: scoresOf(values),
        setScores: (next) => setValues((prev) => ({ ...prev, ...next })),
        method: values.method,
        onMethodChange: (method) => set('method', method),
        priority: priorityOf(values),
        reveal,
        rollLocked:
            !!characterId &&
            typeof initial === 'object' &&
            initial.method === 'rolled',
    });

    const setArchetype = useCallback(
        (archetype: DraftInput['archetype']) => {
            setValues((prev) => {
                const next = { ...prev, archetype };

                const rec =
                    prev.method === 'standard'
                        ? rerecommendScores(
                              scoresOf(prev),
                              priorityOf(prev),
                              priorityOf(next)
                          )
                        : null;

                return {
                    ...next,
                    ...rec,
                    ...(rec && { primaryAbility: priorityOf(next)?.[0] }),
                };
            });
        },
        [priorityOf]
    );

    const setClass = useCallback(
        (classId: string) =>
            setValues((prev) => {
                const nextPriority = priorityOf(prev, classId);

                const rec =
                    prev.method === 'standard'
                        ? rerecommendScores(
                              scoresOf(prev),
                              priorityOf(prev),
                              nextPriority
                          )
                        : null;

                return {
                    ...prev,
                    classId,
                    class:
                        classMode.classes.find((c) => c.id === classId)?.name ??
                        prev.class,
                    ...rec,
                    ...(rec && { primaryAbility: nextPriority?.[0] }),
                    ...(prev.choices && {
                        choices: { ...prev.choices, classChoices: undefined },
                    }),
                };
            }),
        [classMode.classes, priorityOf]
    );

    const { generate } = usePlayerDraftGenerate({
        campaignId,
        values,
        setValues,
        start,
        raceNames,
        classBased,
        classes: classMode.classes,
        autoGenerate:
            initial === 'generate' &&
            raceList !== undefined &&
            !classMode.pending,
    });

    const ai = useDraftAi({ campaignId, values, setValues, start });

    const { choices, classId } = values;

    const choicesData = useMemo(
        () => draftChoicesState(choices, classBased ? classId : undefined),
        [choices, classBased, classId]
    );

    const submit = usePlayerDraftSubmit({
        campaignId,
        characterId,
        values,
        classBased,
    });

    return {
        form: {
            values,
            set,
            setScore: abilityMethod.setScore,
            setArchetype,
            classes: classBased
                ? { list: classMode.classes, set: setClass }
                : null,
            method: values.method,
            setMethod: abilityMethod.setMethod,
            rolls: abilityMethod.rolls,
            roll: abilityMethod.roll,
            rollLocked: abilityMethod.rollLocked,
        },
        choices: {
            data: choicesData,
            set: (next: ChoicesState) => {
                submit.clearIssues();
                setValues((prev) => ({
                    ...prev,
                    choices: stateDraftChoices(next),
                }));
            },
            setSkills: (classSkills: SkillKey[]) => {
                submit.clearIssues();
                setValues((prev) => ({ ...prev, classSkills }));
            },
            enabled: classBased,
        },
        generate,
        ai,
        submit: {
            run: submit.run,
            choiceIssues: submit.choiceIssues,
            isPending: submit.isPending,
            isSuccess: submit.isSuccess,
            error: submit.error,
        },
        scoreStatus: abilityMethod.status,
        reveal,
    };
}

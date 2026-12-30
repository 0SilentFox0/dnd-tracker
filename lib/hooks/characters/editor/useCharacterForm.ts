import { useCallback, useMemo, useState } from 'react';

import { useCharacterSubmit } from './useCharacterSubmit';
import { useSkillEdits } from './useSkillEdits';

import { buildCharacterFormBindings } from '@/lib/utils/characters/form/bindings';
import {
    initialFormData,
    type InitialFormOptions,
} from '@/lib/utils/characters/form/initial';
import type { CharacterFormData } from '@/types/characters';
import type { HeroClassRow } from '@/types/characters/hero-classes';

interface UseCharacterFormOptions extends InitialFormOptions {
    recommendScores?: Record<string, HeroClassRow>;
    classesById?: Record<string, HeroClassRow>;
    requireRace?: boolean;
    requireClass?: boolean;
    onSubmit: (data: CharacterFormData) => Promise<CharacterFormData | void>;
    onCancel?: () => void;
}

export function useCharacterForm(options: UseCharacterFormOptions) {
    const { heroForm } = options;

    const [formData, setFormData] = useState(() => initialFormData(options));

    const updateField = useCallback(
        <K extends keyof CharacterFormData>(
            field: K,
            value: CharacterFormData[K]
        ) => {
            setFormData((prev) => ({ ...prev, [field]: value }));
        },
        []
    );

    const updateFields = useCallback((fields: Partial<CharacterFormData>) => {
        setFormData((prev) => ({ ...prev, ...fields }));
    }, []);

    const skillEdits = useSkillEdits(setFormData);

    const recommendScores = options.recommendScores;

    const suggestScores = heroForm?.suggestScores;

    const setWithRecommendation = useCallback<typeof setFormData>(
        (update) =>
            setFormData((prev) => {
                const next =
                    typeof update === 'function' ? update(prev) : update;

                return recommendScores && suggestScores
                    ? suggestScores(prev, next, recommendScores)
                    : next;
            }),
        [recommendScores, suggestScores]
    );

    const { status, handleSubmit } = useCharacterSubmit(formData, {
        ...options,
        setFormData,
    });

    const handleCancel = useCallback(() => options.onCancel?.(), [options]);

    const classesById = options.classesById ?? recommendScores;

    const firstClassId = formData.basicInfo.classes?.[0]?.classId;

    const fromClass = useMemo(
        () =>
            heroForm?.saves([
                {
                    class:
                        (firstClassId && classesById?.[firstClassId]) || null,
                },
            ]),
        [heroForm, firstClassId, classesById]
    );

    const bindings = useMemo(
        () =>
            buildCharacterFormBindings(
                formData,
                recommendScores ? setWithRecommendation : setFormData,
                skillEdits,
                fromClass
            ),
        [
            formData,
            recommendScores,
            setWithRecommendation,
            skillEdits,
            fromClass,
        ]
    );

    return {
        formData,
        status,
        ...bindings,
        actions: {
            updateField,
            updateFields,
            ...skillEdits,
            handleSubmit,
            handleCancel,
            setFormData,
        },
    };
}

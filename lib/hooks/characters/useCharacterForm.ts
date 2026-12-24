import { useCallback, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';

import { useSkillEdits } from './useSkillEdits';

import { basicInfoIssue } from '@/lib/utils/characters/form/basic-info-issue';
import { buildCharacterFormBindings } from '@/lib/utils/characters/form/bindings';
import {
    initialFormData,
    type InitialFormOptions,
} from '@/lib/utils/characters/form/initial';
import { withRecommendedScores } from '@/lib/utils/characters/form/recommended-scores';
import type { CharacterFormData } from '@/types/characters';
import type { GameClassData } from '@/types/classes';

interface UseCharacterFormOptions extends InitialFormOptions {
    recommendScores?: Record<string, GameClassData>;
    classesById?: Record<string, GameClassData>;
    requireRace?: boolean;
    requireClass?: boolean;
    onSubmit: (data: CharacterFormData) => Promise<CharacterFormData | void>;
    onCancel?: () => void;
}

export function useCharacterForm(options: UseCharacterFormOptions) {
    const t = useTranslations('characters.form.validation');

    const { heroForm } = options;

    const [formData, setFormData] = useState(() => initialFormData(options));

    const [isLoading, setIsLoading] = useState(false);

    const [error, setError] = useState<string | null>(null);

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

    const requireRace = options.requireRace ?? true;

    const requireClass = options.requireClass ?? true;

    const setWithRecommendation = useCallback<typeof setFormData>(
        (update) =>
            setFormData((prev) => {
                const next =
                    typeof update === 'function' ? update(prev) : update;

                return recommendScores
                    ? withRecommendedScores(prev, next, recommendScores)
                    : next;
            }),
        [recommendScores]
    );

    const handleSubmit = useCallback(
        async (e: React.FormEvent) => {
            e.preventDefault();
            setError(null);

            const issue = basicInfoIssue(formData.basicInfo, {
                race: requireRace,
                class: requireClass,
            });

            if (issue) {
                setError(t(issue));

                return;
            }

            setIsLoading(true);
            try {
                const next = await options.onSubmit(formData);

                if (next) setFormData(next);
            } catch (err) {
                setError((err as Error).message);
            } finally {
                setIsLoading(false);
            }
        },
        [formData, options, requireRace, requireClass, t]
    );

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
        status: { isLoading, error },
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

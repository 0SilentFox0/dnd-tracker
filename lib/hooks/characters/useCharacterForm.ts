import { useCallback, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';

import {
    CharacterType,
    type CharacterTypeValue,
} from '@/lib/constants/characters';
import { characterToFormData } from '@/lib/utils/characters/character-form';
import { buildCharacterFormBindings } from '@/lib/utils/characters/form/bindings';
import { defaultCharacterFormData } from '@/lib/utils/characters/form/defaults';
import { withRecommendedScores } from '@/lib/utils/characters/form/recommended-scores';
import { type SkillLevel, skillLevelOf } from '@/lib/utils/characters/skills';
import type { SystemData } from '@/lib/utils/rules/systems/slot';
import type { HeroFormRules } from '@/lib/utils/rules/systems/types';
import type { Character } from '@/types/characters';
import { CharacterFormData } from '@/types/characters';
import type { GameClassData } from '@/types/classes';

interface UseCharacterFormOptions {
    initialData?: Partial<Character> | Partial<CharacterFormData>;
    type?: CharacterTypeValue;
    recommendScores?: Record<string, GameClassData>;
    classesById?: Record<string, GameClassData>;
    heroForm?: HeroFormRules;
    requireRace?: boolean;
    requireClass?: boolean;
    seedCharacteristics?: () => SystemData | undefined;
    onSubmit: (data: CharacterFormData) => Promise<CharacterFormData | void>;
    onCancel?: () => void;
}

export function useCharacterForm(options: UseCharacterFormOptions) {
    const t = useTranslations('characters.form.validation');

    const base = options.initialData
        ? 'basicInfo' in options.initialData
            ? { ...defaultCharacterFormData, ...options.initialData }
            : characterToFormData(options.initialData as Partial<Character>, {
                  slots: options.heroForm?.slots,
              })
        : defaultCharacterFormData;

    const [formData, setFormData] = useState<CharacterFormData>(() => {
        const typed = options.type
            ? { ...base, basicInfo: { ...base.basicInfo, type: options.type } }
            : base;

        const seed = typed.characteristics
            ? undefined
            : options.seedCharacteristics?.();

        return seed ? { ...typed, characteristics: seed } : typed;
    });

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

    const toggleSavingThrow = useCallback((ability: string) => {
        setFormData((prev) => ({
            ...prev,
            skills: {
                ...prev.skills,
                savingThrows: {
                    ...prev.skills.savingThrows,
                    [ability]: !prev.skills.savingThrows[ability],
                },
            },
        }));
    }, []);

    const setSkillLevel = useCallback((skill: string, level: SkillLevel) => {
        setFormData((prev) => ({
            ...prev,
            skills: {
                ...prev.skills,
                skills: { ...prev.skills.skills, [skill]: level },
            },
        }));
    }, []);

    const toggleSkill = useCallback(
        (skill: string) =>
            setFormData((prev) => ({
                ...prev,
                skills: {
                    ...prev.skills,
                    skills: {
                        ...prev.skills.skills,
                        [skill]: skillLevelOf(prev.skills.skills[skill])
                            ? 0
                            : 1,
                    },
                },
            })),
        []
    );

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

            if (requireRace && !formData.basicInfo.race) {
                setError(t('raceRequired'));

                return;
            }

            if (requireClass && !formData.basicInfo.class.trim()) {
                setError(t('classRequired'));

                return;
            }

            if (
                formData.basicInfo.type === CharacterType.PLAYER &&
                !formData.basicInfo.controlledBy
            ) {
                setError(t('controllerRequired'));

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

    const handleCancel = useCallback(() => {
        if (options.onCancel) {
            options.onCancel();
        }
    }, [options]);

    const classesById = options.classesById ?? recommendScores;

    const firstClassId = formData.basicInfo.classes?.[0]?.classId;

    const savesOf = options.heroForm?.saves;

    const fromClass = useMemo(
        () =>
            savesOf?.([
                {
                    class:
                        (firstClassId && classesById?.[firstClassId]) || null,
                },
            ]),
        [savesOf, firstClassId, classesById]
    );

    const {
        basicInfo,
        abilityScores,
        combatStats,
        skills,
        spellcasting,
        abilities,
        characteristics,
    } = useMemo(
        () =>
            buildCharacterFormBindings(
                formData,
                recommendScores ? setWithRecommendation : setFormData,
                { toggleSavingThrow, toggleSkill, setSkillLevel },
                fromClass
            ),
        [
            formData,
            recommendScores,
            setWithRecommendation,
            toggleSavingThrow,
            toggleSkill,
            setSkillLevel,
            fromClass,
        ]
    );

    return {
        formData,
        status: { isLoading, error },
        basicInfo,
        abilityScores,
        combatStats,
        skills,
        spellcasting,
        abilities,
        characteristics,
        actions: {
            updateField,
            updateFields,
            toggleSavingThrow,
            toggleSkill,
            setSkillLevel,
            handleSubmit,
            handleCancel,
            setFormData,
        },
    };
}

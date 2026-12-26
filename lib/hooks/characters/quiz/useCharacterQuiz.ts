'use client';

import { useCallback, useMemo, useState } from 'react';

import {
    createKeyedStorage,
    createStorageValue,
    useStorageValue,
} from '@/lib/hooks/common';
import {
    missingRequired,
    stepProgress,
    visibleExtras,
    visibleQuestions,
    visibleSteps,
} from '@/lib/utils/characters/quiz/steps';
import type {
    QuizDef,
    QuizMode,
    QuizRole,
    QuizStep,
} from '@/types/characters/quiz';

interface UseCharacterQuizInput<V> {
    def: QuizDef<V>;
    values: V;
    role: QuizRole;
    storageKey: string;
}

const modeStore = createKeyedStorage<QuizMode>((key) =>
    createStorageValue<QuizMode>(key, 'quick', {
        parse: (raw) => (raw === 'advanced' ? 'advanced' : 'quick'),
        serialize: (v) => v,
    })
);

export type CharacterQuizView<V> = ReturnType<typeof useCharacterQuiz<V>>;

export function useCharacterQuiz<V>({
    def,
    values,
    role,
    storageKey,
}: UseCharacterQuizInput<V>) {
    const store = modeStore(storageKey);

    const mode = useStorageValue(store, 'quick');

    const setMode = useCallback((m: QuizMode) => store.set(m), [store]);

    const ctx = useMemo(() => ({ mode, role, values }), [mode, role, values]);

    const steps = useMemo(() => visibleSteps(def, ctx), [def, ctx]);

    const missing = useMemo(() => missingRequired(def, ctx), [def, ctx]);

    const progress = useMemo(
        () =>
            Object.fromEntries(
                steps.map((s) => [s.id, stepProgress(s, ctx)])
            ) as Record<string, { filled: number; total: number }>,
        [steps, ctx]
    );

    const [currentId, setCurrentId] = useState(def.steps[0]?.id ?? '');

    const stepIndex = useMemo(() => {
        const direct = steps.findIndex((s) => s.id === currentId);

        if (direct >= 0) return direct;

        const order = def.steps.map((s) => s.id);

        const from = order.indexOf(currentId);

        const next = steps.findIndex((s) => order.indexOf(s.id) > from);

        return next >= 0 ? next : steps.length - 1;
    }, [steps, def, currentId]);

    const step: QuizStep<V> = steps[stepIndex];

    const questions = useMemo(
        () => (step ? visibleQuestions(step, ctx) : []),
        [step, ctx]
    );

    const extras = useMemo(
        () => (step ? visibleExtras(step, ctx) : []),
        [step, ctx]
    );

    const goTo = useCallback((id: string) => setCurrentId(id), []);

    const next = useCallback(() => {
        const target = steps[stepIndex + 1];

        if (target) setCurrentId(target.id);
    }, [steps, stepIndex]);

    const back = useCallback(() => {
        const target = steps[stepIndex - 1];

        if (target) setCurrentId(target.id);
    }, [steps, stepIndex]);

    const goToFirstMissing = useCallback(() => {
        if (missing[0]) setCurrentId(missing[0].stepId);
    }, [missing]);

    return {
        mode,
        setMode,
        steps,
        stepIndex,
        step,
        questions,
        extras,
        goTo,
        next,
        back,
        isFirst: stepIndex <= 0,
        isLast: stepIndex >= steps.length - 1,
        missing,
        canCreate: missing.length === 0,
        progress,
        goToFirstMissing,
    };
}

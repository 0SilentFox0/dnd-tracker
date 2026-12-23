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
    visibleQuestions,
    visibleScreens,
    visibleSteps,
} from '@/lib/utils/characters/quiz/steps';
import type { QuizDef, QuizMode, QuizRole, QuizStep } from '@/types/quiz';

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

    const [position, setPosition] = useState<{
        stepId: string;
        screenId: string | null;
    }>({ stepId: def.steps[0]?.id ?? '', screenId: null });

    const currentId = position.stepId;

    const stepIndex = useMemo(() => {
        const direct = steps.findIndex((s) => s.id === currentId);

        if (direct >= 0) return direct;

        const order = def.steps.map((s) => s.id);

        const from = order.indexOf(currentId);

        const next = steps.findIndex((s) => order.indexOf(s.id) > from);

        return next >= 0 ? next : steps.length - 1;
    }, [steps, def, currentId]);

    const step: QuizStep<V> = steps[stepIndex];

    const screensByStep = useMemo(
        () => steps.map((s) => visibleScreens(s, ctx)),
        [steps, ctx]
    );

    const screens = useMemo(
        () => screensByStep[stepIndex] ?? [],
        [screensByStep, stepIndex]
    );

    const screenIndex = useMemo(() => {
        const found = screens.findIndex((s) => s.id === position.screenId);

        return found >= 0 ? found : 0;
    }, [screens, position.screenId]);

    const screen = screens[screenIndex];

    const questions = useMemo(
        () => (step ? visibleQuestions(step, ctx) : []),
        [step, ctx]
    );

    const goTo = useCallback(
        (id: string) => setPosition({ stepId: id, screenId: null }),
        []
    );

    const next = useCallback(() => {
        if (screenIndex < screens.length - 1) {
            setPosition({
                stepId: step.id,
                screenId: screens[screenIndex + 1].id,
            });

            return;
        }

        const target = steps[stepIndex + 1];

        if (target) setPosition({ stepId: target.id, screenId: null });
    }, [steps, step, stepIndex, screens, screenIndex]);

    const back = useCallback(() => {
        if (screenIndex > 0) {
            setPosition({
                stepId: step.id,
                screenId: screens[screenIndex - 1].id,
            });

            return;
        }

        const target = steps[stepIndex - 1];

        if (!target) return;

        const prev = screensByStep[stepIndex - 1];

        setPosition({ stepId: target.id, screenId: prev[prev.length - 1].id });
    }, [steps, step, stepIndex, screens, screenIndex, screensByStep]);

    const goToFirstMissing = useCallback(() => {
        if (missing[0])
            setPosition({
                stepId: missing[0].stepId,
                screenId: missing[0].screenId,
            });
    }, [missing]);

    return {
        mode,
        setMode,
        steps,
        stepIndex,
        step,
        screens,
        screenIndex,
        screen,
        questions,
        goTo,
        next,
        back,
        isFirst: stepIndex <= 0 && screenIndex <= 0,
        isLast:
            stepIndex >= steps.length - 1 && screenIndex >= screens.length - 1,
        missing,
        canCreate: missing.length === 0,
        progress,
        goToFirstMissing,
    };
}

import type {
    QuizContext,
    QuizDef,
    QuizQuestion,
    QuizScreen,
    QuizStep,
} from '@/types/quiz';

export const visibleQuestions = <V>(
    step: QuizStep<V>,
    ctx: QuizContext<V>
): QuizQuestion<V>[] =>
    step.questions.filter(
        (q) =>
            (!q.advanced || ctx.mode === 'advanced') &&
            (!q.dmOnly || ctx.role === 'dm') &&
            (q.visible?.(ctx) ?? true)
    );

export const DEFAULT_SCREEN = 'main';

export const MAX_QUESTIONS_PER_SCREEN = 3;

export const visibleScreens = <V>(
    step: QuizStep<V>,
    ctx: QuizContext<V>
): QuizScreen<V>[] => {
    const screens: QuizScreen<V>[] = [];

    for (const q of visibleQuestions(step, ctx)) {
        const id = q.screen ?? DEFAULT_SCREEN;

        const found = screens.find((s) => s.id === id);

        if (found) found.questions.push(q);
        else screens.push({ id, questions: [q] });
    }

    return screens;
};

export const screenOfQuestion = <V>(
    step: QuizStep<V>,
    ctx: QuizContext<V>,
    questionId: string
): string | undefined =>
    visibleScreens(step, ctx).find((s) =>
        s.questions.some((q) => q.id === questionId)
    )?.id;

export const visibleSteps = <V>(
    def: QuizDef<V>,
    ctx: QuizContext<V>
): QuizStep<V>[] =>
    def.steps.filter((step) => visibleQuestions(step, ctx).length > 0);

const isFilled = <V>(q: QuizQuestion<V>, values: V): boolean =>
    q.isFilled?.(values) ?? true;

export const missingRequired = <V>(
    def: QuizDef<V>,
    ctx: QuizContext<V>
): { stepId: string; screenId: string; questionId: string }[] =>
    visibleSteps(def, ctx).flatMap((step) =>
        visibleQuestions(step, ctx)
            .filter((q) => q.required && !isFilled(q, ctx.values))
            .map((q) => ({
                stepId: step.id,
                screenId: q.screen ?? DEFAULT_SCREEN,
                questionId: q.id,
            }))
    );

export const stepProgress = <V>(
    step: QuizStep<V>,
    ctx: QuizContext<V>
): { filled: number; total: number } => {
    const questions = visibleQuestions(step, ctx).filter((q) => q.isFilled);

    return {
        filled: questions.filter((q) => isFilled(q, ctx.values)).length,
        total: questions.length,
    };
};

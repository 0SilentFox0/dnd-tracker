import type {
    QuizContext,
    QuizDef,
    QuizQuestion,
    QuizStep,
} from '@/types/characters/quiz';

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

export const visibleExtras = <V>(
    step: QuizStep<V>,
    ctx: QuizContext<V>
): { question: QuizQuestion<V>; filled: boolean }[] =>
    visibleQuestions(step, ctx)
        .filter((q) => q.extra)
        .map((question) => ({
            question,
            filled: question.isFilled?.(ctx.values) ?? false,
        }));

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
): { stepId: string; questionId: string }[] =>
    visibleSteps(def, ctx).flatMap((step) =>
        visibleQuestions(step, ctx)
            .filter((q) => q.required && !isFilled(q, ctx.values))
            .map((q) => ({ stepId: step.id, questionId: q.id }))
    );

export const stepProgress = <V>(
    step: QuizStep<V>,
    ctx: QuizContext<V>
): { filled: number; total: number } => {
    const visible = visibleQuestions(step, ctx).filter(
        (q) => q.isFilled && !q.extra
    );

    const required = visible.filter((q) => q.required);

    const questions = required.length > 0 ? required : visible;

    return {
        filled: questions.filter((q) => isFilled(q, ctx.values)).length,
        total: questions.length,
    };
};

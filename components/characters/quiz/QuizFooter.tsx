'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { QuizScreenDots } from '@/components/quiz/QuizScreenDots';
import { Button } from '@/components/ui/button';
import type { CharacterQuizView } from '@/lib/hooks/characters';

export interface QuizFooterAction {
    label: string;
    pendingLabel: string;
    pending: boolean;
    disabled?: boolean;
}

interface QuizFooterProps<V> {
    quiz: CharacterQuizView<V>;
    revealed: boolean;
    error?: string | null;
    notice?: string | null;
    action: QuizFooterAction;
    cancelHref: string;
}

export function QuizFooter<V>({
    quiz,
    revealed,
    error,
    notice,
    action,
    cancelHref,
}: QuizFooterProps<V>) {
    const t = useTranslations('characterQuiz');

    const tc = useTranslations('common');

    return (
        <div className="space-y-2">
            {revealed && quiz.missing.length > 0 && (
                <p
                    role="alert"
                    className="text-sm text-hud-danger"
                >
                    {[
                        ...new Set(
                            quiz.missing.map(
                                (m) => m.questionId
                            )
                        ),
                    ]
                        .map((qid) =>
                            t(
                                `missing.${qid}` as Parameters<
                                    typeof t
                                >[0]
                            )
                        )
                        .join(' · ')}
                </p>
            )}
            {error && (
                <p
                    role="alert"
                    className="text-sm text-hud-danger"
                >
                    {error}
                </p>
            )}
            {notice && (
                <p role="status" className="text-sm text-hud-muted">
                    {notice}
                </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
                <Button type="button" variant="outline" asChild>
                    <Link href={cancelHref}>
                        {tc('actions.cancel')}
                    </Link>
                </Button>
                <QuizScreenDots
                    count={quiz.screens.length}
                    index={quiz.screenIndex}
                    label={t('screenProgress', {
                        current: quiz.screenIndex + 1,
                        total: quiz.screens.length,
                    })}
                />
                <div className="flex gap-2">
                    {!quiz.isFirst && (
                        <Button
                            type="button"
                            variant="outline"
                            onClick={quiz.back}
                        >
                            {t('back')}
                        </Button>
                    )}
                    {!quiz.isLast && (
                        <Button
                            type="button"
                            variant="outline"
                            onClick={quiz.next}
                        >
                            {t('continue')}
                        </Button>
                    )}
                    <Button
                        type="submit"
                        disabled={action.pending || action.disabled}
                    >
                        {action.pending ? action.pendingLabel : action.label}
                    </Button>
                </div>
            </div>
        </div>
    );
}

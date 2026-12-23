'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { QuizScreenDots } from '@/components/quiz/QuizScreenDots';
import { Button } from '@/components/ui/button';
import type { CharacterQuizView } from '@/lib/hooks/characters';
import type { CharacterFormData } from '@/types/characters';

interface QuizFooterProps {
    campaignId: string;
    quiz: CharacterQuizView<CharacterFormData>;
    revealed: boolean;
    error?: string | null;
    isLoading: boolean;
    disabled?: boolean;
}

export function QuizFooter({
    campaignId: id,
    quiz,
    revealed,
    error,
    isLoading,
    disabled,
}: QuizFooterProps) {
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
            <div className="flex flex-wrap items-center justify-between gap-2">
                <Button type="button" variant="outline" asChild>
                    <Link
                        href={`/campaigns/${id}/dm/characters`}
                    >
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
                    <Button type="submit" disabled={isLoading || disabled}>
                        {isLoading
                            ? tc('actions.creating')
                            : t('create')}
                    </Button>
                </div>
            </div>
        </div>
    );
}

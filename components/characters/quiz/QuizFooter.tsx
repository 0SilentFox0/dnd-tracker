'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ArrowLeft, ArrowRight } from 'lucide-react';

import { HudButton } from '@/components/hud';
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
    extras?: ReactNode;
}

export function QuizFooter<V>({
    quiz,
    revealed,
    error,
    notice,
    action,
    cancelHref,
    extras,
}: QuizFooterProps<V>) {
    const t = useTranslations('characterQuiz');

    const tc = useTranslations('common');

    const missing = [...new Set(quiz.missing.map((m) => m.questionId))]
        .map((qid) => t(`missing.${qid}` as Parameters<typeof t>[0]))
        .join(' · ');

    const blocked = !quiz.canCreate;

    return (
        <div className="quiz-footer">
            <div className="quiz-footer-side">
                {quiz.isFirst ? (
                    <Link href={cancelHref} className="quiz-btn">
                        {tc('actions.cancel')}
                    </Link>
                ) : (
                    <HudButton className="quiz-btn" onClick={quiz.back}>
                        <ArrowLeft aria-hidden />
                        {t('back')}
                    </HudButton>
                )}
                {extras}
            </div>
            <div className="quiz-footer-info">
                {revealed && missing && (
                    <p role="alert" className="text-hud-danger">
                        {missing}
                    </p>
                )}
                {!revealed && quiz.isLast && missing && <p>{missing}</p>}
                {error && (
                    <p role="alert" className="text-hud-danger">
                        {error}
                    </p>
                )}
                {notice && <p role="status">{notice}</p>}
            </div>
            <div className="quiz-footer-side">
                <HudButton
                    type="submit"
                    className={quiz.isLast ? 'quiz-cta' : 'quiz-btn'}
                    disabled={action.pending || action.disabled}
                    // not `disabled`: a click leads to the first missing answer
                    aria-disabled={blocked || undefined}
                    title={blocked ? missing : undefined}
                >
                    {action.pending ? action.pendingLabel : action.label}
                </HudButton>
                {!quiz.isLast && (
                    <HudButton className="quiz-cta" onClick={quiz.next}>
                        {t('continue')}
                        <ArrowRight aria-hidden />
                    </HudButton>
                )}
            </div>
        </div>
    );
}

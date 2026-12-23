'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ArrowLeft, ArrowRight } from 'lucide-react';

import { HudButton } from '@/components/hud';

export interface QuizNav {
    isFirst: boolean;
    isLast: boolean;
    canCreate: boolean;
    missing: readonly { questionId: string }[];
    back(): void;
    next(): void;
}

export interface QuizFooterAction {
    label: string;
    pendingLabel: string;
    pending: boolean;
    disabled?: boolean;
}

interface QuizFooterProps {
    nav: QuizNav;
    missingLabel: (questionId: string) => string;
    revealed: boolean;
    status?: { error?: string | null; notice?: string | null };
    action: QuizFooterAction;
    cancelHref: string;
    extras?: ReactNode;
}

export function QuizFooter({
    nav,
    missingLabel,
    revealed,
    status: { error, notice } = {},
    action,
    cancelHref,
    extras,
}: QuizFooterProps) {
    const t = useTranslations('characterQuiz');

    const tc = useTranslations('common');

    const blocked = !nav.canCreate;

    const missing = [...new Set(nav.missing.map((m) => m.questionId))]
        .map(missingLabel)
        .join(' · ');

    return (
        <div className="quiz-footer">
            <div className="quiz-footer-side">
                {nav.isFirst ? (
                    <Link href={cancelHref} className="quiz-btn">
                        {tc('actions.cancel')}
                    </Link>
                ) : (
                    <HudButton className="quiz-btn" onClick={nav.back}>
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
                {!revealed && nav.isLast && missing && <p>{missing}</p>}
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
                    className={nav.isLast ? 'quiz-cta' : 'quiz-btn'}
                    disabled={action.pending || action.disabled}
                    // not `disabled`: a click leads to the first missing answer
                    aria-disabled={blocked || undefined}
                    title={blocked ? missing : undefined}
                >
                    {action.pending ? action.pendingLabel : action.label}
                </HudButton>
                {!nav.isLast && (
                    <HudButton className="quiz-cta" onClick={nav.next}>
                        {t('continue')}
                        <ArrowRight aria-hidden />
                    </HudButton>
                )}
            </div>
        </div>
    );
}

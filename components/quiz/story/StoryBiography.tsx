'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import './story.css';
import { HudButton } from '@/components/hud';
import { Textarea } from '@/components/ui/textarea';
import type { StoryIdentityView } from '@/lib/hooks/characters';
import { BACKGROUND_LIMIT } from '@/lib/utils/characters/story';

interface StoryBiographyProps {
    identity: Pick<StoryIdentityView, 'values' | 'set' | 'quiz'>;
    field: { label: string; placeholder: string };
    /** A text rolled from outside the story fades in */
    fade?: { spinning: boolean; settled: boolean };
    children?: ReactNode;
}

export function StoryBiography({
    identity: { values, set, quiz },
    field,
    fade,
    children,
}: StoryBiographyProps) {
    const t = useTranslations('heroStory');

    return (
        <div className="quiz-biography">
            <div
                className="quiz-biography-text hud-roll-fade"
                data-settled={fade?.settled}
                style={fade?.spinning ? { opacity: 0 } : undefined}
            >
                <Textarea
                    aria-label={field.label}
                    rows={6}
                    maxLength={BACKGROUND_LIMIT}
                    value={values.background ?? ''}
                    placeholder={field.placeholder}
                    onChange={(e) => set({ background: e.target.value })}
                />
            </div>
            {quiz.canReplace && (
                <HudButton className="quiz-btn" onClick={quiz.replace}>
                    {t('replace')}
                </HudButton>
            )}
            {quiz.truncated && (
                <p className="quiz-panel-note">{t('truncated')}</p>
            )}
            {children}
        </div>
    );
}

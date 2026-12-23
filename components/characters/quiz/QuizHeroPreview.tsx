'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { HeroPreviewCard } from '@/components/quiz/HeroPreviewCard';
import {
    type PortraitAction,
    QuizPortraitDialog,
} from '@/components/quiz/QuizPortraitDialog';
import type { HeroFeature, HeroPreview } from '@/types/quiz';

interface QuizHeroPreviewProps {
    hero: {
        card: HeroPreview;
        facts: { kind: HeroFeature['source']; text: string }[];
        features: HeroFeature[];
    };
    portrait: {
        src?: string;
        rolling?: boolean;
        /** the hero's own photo; `src` may be the race art instead */
        own: string;
        onChange: (value: string) => void;
        actions?: PortraitAction[];
    };
}

/** The hero card of both quizzes with the photo dialog it opens */
export function QuizHeroPreview({ hero, portrait }: QuizHeroPreviewProps) {
    const t = useTranslations('characterQuiz.preview');

    const tAbility = useTranslations('gameTerms.abilities');

    const [open, setOpen] = useState(false);

    const { src, rolling, own, onChange, actions } = portrait;

    return (
        <>
            <HeroPreviewCard
                preview={hero.card}
                portrait={{
                    src,
                    rolling,
                    edit: { label: t('edit'), onClick: () => setOpen(true) },
                }}
                facts={hero.facts}
                scoresTitle={t('scores')}
                features={{
                    title: t('features'),
                    empty: t('noFeatures'),
                    items: hero.features,
                }}
                placeholders={{ name: t('unnamed'), empty: '—' }}
                abilityLabel={(key) => tAbility(`${key}.short`)}
            />
            <QuizPortraitDialog
                open={open}
                onOpenChange={setOpen}
                value={own}
                photo={{ src, rolling }}
                onChange={onChange}
                actions={actions}
            />
        </>
    );
}

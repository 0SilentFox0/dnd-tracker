'use client';

import { useTranslations } from 'next-intl';

import { RuleCardView } from './RuleCardView';

import type { RuleCard } from '@/types/rule-book';

export function NotePreview({ card }: { card: RuleCard }) {
    const t = useTranslations('ruleBook.screen');

    return (
        <figure className="space-y-1">
            <figcaption className="text-sm text-hud-muted">
                {t('preview')}
            </figcaption>
            <div className="rb-preview">
                <RuleCardView card={card} />
            </div>
        </figure>
    );
}

'use client';

import { useTranslations } from 'next-intl';

import { SwitchField } from '@/components/ui/switch-field';
import { Textarea } from '@/components/ui/textarea';
import { SLIDE_NOTES_MAX } from '@/lib/constants/show';
import type { Slide } from '@/types/show';

export function SlideNotesField({
    slide,
    notes,
    onNotesChange,
    onHiddenChange,
}: {
    slide: Slide;
    notes: string;
    onNotesChange(notes: string): void;
    onHiddenChange(hidden: boolean): void;
}) {
    const t = useTranslations('show');

    return (
        <section className="flex flex-col gap-3">
            <h3 className="hud-label">{t('during.title')}</h3>
            <SwitchField
                id={`slide-hidden-${slide.id}`}
                label={t('during.hidden')}
                description={t('during.hiddenHint')}
                checked={!!slide.hidden}
                onCheckedChange={onHiddenChange}
            />
            <div>
                <Textarea
                    aria-label={t('during.notes')}
                    placeholder={t('during.notes')}
                    maxLength={SLIDE_NOTES_MAX}
                    rows={4}
                    value={notes}
                    onChange={(e) => onNotesChange(e.target.value)}
                />
                <p className="mt-1 text-xs text-hud-muted">
                    {t('during.notesHint')}
                </p>
            </div>
        </section>
    );
}

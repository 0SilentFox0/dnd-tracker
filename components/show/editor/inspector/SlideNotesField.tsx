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
    const te = useTranslations('showEditor');

    return (
        <section className="flex flex-col gap-3">
            <h3 className="hud-label">{te('during.title')}</h3>
            <SwitchField
                className="[&_[data-slot=label]]:text-sm"
                id={`slide-hidden-${slide.id}`}
                label={te('during.hidden')}
                description={te('during.hiddenHint')}
                checked={!!slide.hidden}
                onCheckedChange={onHiddenChange}
            />
            <div>
                <Textarea
                    aria-label={te('during.notes')}
                    placeholder={te('during.notes')}
                    maxLength={SLIDE_NOTES_MAX}
                    rows={4}
                    value={notes}
                    onChange={(e) => onNotesChange(e.target.value)}
                />
                <p className="mt-1 text-xs text-hud-muted">
                    {te('during.notesHint')}
                </p>
            </div>
        </section>
    );
}

'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Pencil } from 'lucide-react';

import { useProfile } from '../ProfileContext';

import { HudSection } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { NOTES_MAX } from '@/lib/constants/characters';
import { useCharacterNotes } from '@/lib/hooks/characters';
import { useKeptDraft } from '@/lib/hooks/common';

export function PlayerNotes() {
    const { campaignId, characterId, sheet } = useProfile();

    const t = useTranslations('characterProfile.notes');

    const tc = useTranslations('common.actions');

    const { save, isPending } = useCharacterNotes(campaignId, characterId);

    const notes = sheet.story.notes;

    const [draft, setDraft] = useKeptDraft<string | null>(
        'notes',
        null,
        (d) => d !== null && d !== (notes ?? '')
    );

    const [opened, setOpened] = useState(false);

    const open = () => {
        setOpened(true);
        setDraft(() => notes ?? '');
    };

    const close = () => setDraft(() => null);

    const commit = async () => {
        if (draft !== null && (await save(draft)))
            setDraft((d) => (d === draft ? null : d));
    };

    return (
        <HudSection
            panel
            className="mt-6"
            title={t('title')}
            action={
                draft === null && (
                    <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={t('edit')}
                        onClick={open}
                    >
                        <Pencil className="size-4" />
                    </Button>
                )
            }
        >
            {draft === null ? (
                notes ? (
                    <p className="text-sm leading-relaxed whitespace-pre-wrap text-hud-bone">
                        {notes}
                    </p>
                ) : (
                    <p className="py-2 text-center text-sm text-hud-muted">
                        {t('empty')}
                    </p>
                )
            ) : (
                <div className="flex flex-col gap-2">
                    <Textarea
                        aria-label={t('field')}
                        maxLength={NOTES_MAX}
                        rows={8}
                        value={draft}
                        onChange={(e) => {
                            const { value } = e.target;

                            setDraft(() => value);
                        }}
                        autoFocus={opened}
                    />
                    <div className="flex gap-2">
                        <Button
                            type="button"
                            size="sm"
                            disabled={isPending}
                            onClick={() => void commit()}
                        >
                            {tc('save')}
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={isPending}
                            onClick={close}
                        >
                            {tc('cancel')}
                        </Button>
                    </div>
                </div>
            )}
        </HudSection>
    );
}

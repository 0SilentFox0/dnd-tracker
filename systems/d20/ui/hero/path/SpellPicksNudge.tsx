'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';

import { useProfile } from '@/components/character-profile/ProfileContext';
import { Button } from '@/components/ui/button';
import {
    firstOpenSpellKey,
    openSpellPicks,
} from '@/systems/d20/rules/classes/path';

const ChoicesDialog = dynamic(() => import('../level-up/ChoicesDialog'), {
    ssr: false,
});

export function SpellPicksNudge({ onPick }: { onPick?: () => void }) {
    const { campaignId, characterId, sheet } = useProfile();

    const t = useTranslations('characterProfile.path');

    const [open, setOpen] = useState(false);

    const count = openSpellPicks(sheet.classProgression);

    const dialog =
        open && !onPick ? (
            <ChoicesDialog
                open={open}
                onOpenChange={setOpen}
                campaignId={campaignId}
                characterId={characterId}
                startAt={firstOpenSpellKey(sheet.classProgression)}
                canCreateBackground={sheet.viewer.isDM}
            />
        ) : null;

    if (count === 0) return dialog;

    return (
        <>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-hud-line p-3">
                <p className="text-sm text-hud-ink">
                    {t('spellNudge', { count })}
                </p>
                {sheet.choices?.canEdit ? (
                    <Button
                        type="button"
                        size="sm"
                        onClick={onPick ?? (() => setOpen(true))}
                    >
                        {t('spellNudgeAction')}
                    </Button>
                ) : null}
            </div>
            {dialog}
        </>
    );
}

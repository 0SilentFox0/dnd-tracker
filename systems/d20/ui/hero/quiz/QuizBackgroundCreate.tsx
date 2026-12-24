'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Plus } from 'lucide-react';

import { CustomBackgroundDialog } from '@/systems/d20/ui/hero/choices/picker/CustomBackgroundDialog';
import { HudButton } from '@/components/hud';

/** Lets the DM add a background to the campaign without leaving the quiz */
export function QuizBackgroundCreate({
    campaignId,
    onCreated,
}: {
    campaignId: string;
    onCreated: (id: string) => void;
}) {
    const label = useTranslations('characterQuiz')('q.background.create');

    const [open, setOpen] = useState(false);

    return (
        <>
            <HudButton
                className="quiz-btn"
                aria-label={label}
                title={label}
                onClick={() => setOpen(true)}
            >
                <Plus aria-hidden />
            </HudButton>
            <CustomBackgroundDialog
                open={open}
                onOpenChange={setOpen}
                campaignId={campaignId}
                onCreated={(b) => onCreated(b.id)}
            />
        </>
    );
}

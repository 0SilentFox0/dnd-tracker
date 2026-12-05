'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { ListOrdered } from 'lucide-react';

import { InitiativeTrack } from '@/components/battle/participants/InitiativeTrack';
import { HUD_GLASS, HudIconButton } from '@/components/hud';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { cn } from '@/lib/utils';

export function InitiativeSheet({
    onReorder,
    className,
}: {
    onReorder?: (order: string[]) => void;
    className?: string;
}) {
    const t = useTranslations('battle.initiative');

    const [open, setOpen] = useState(false);

    return (
        <>
            <HudIconButton
                size="md"
                aria-label={t('open')}
                title={t('open')}
                onClick={() => setOpen(true)}
                className={cn(
                    HUD_GLASS,
                    'pointer-events-auto flex items-center justify-center rounded-xl',
                    className
                )}
            >
                <ListOrdered className="size-5" aria-hidden />
            </HudIconButton>
            <ResponsiveDialog
                hud
                open={open}
                onOpenChange={setOpen}
                title={t('title')}
            >
                <div className="flex max-h-[60vh] justify-center overflow-y-auto">
                    <InitiativeTrack vertical onReorder={onReorder} />
                </div>
            </ResponsiveDialog>
        </>
    );
}

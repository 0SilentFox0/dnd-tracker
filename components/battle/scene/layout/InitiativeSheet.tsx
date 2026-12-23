'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { ListOrdered } from 'lucide-react';

import { DialogBoundary } from '../BattleBoundaries';

import { InitiativeTrack } from '@/components/battle/participants/InitiativeTrack';
import { HUD_TOP_TILE, HudIconButton } from '@/components/hud';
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
                className={cn(HUD_TOP_TILE, className)}
            >
                <ListOrdered className="size-5" aria-hidden />
            </HudIconButton>
            <ResponsiveDialog
                hud
                open={open}
                onOpenChange={setOpen}
                title={t('title')}
            >
                <DialogBoundary open={open} onClose={() => setOpen(false)}>
                    <div className="max-h-[60vh] overflow-y-auto">
                        <InitiativeTrack wrap onReorder={onReorder} />
                    </div>
                </DialogBoundary>
            </ResponsiveDialog>
        </>
    );
}

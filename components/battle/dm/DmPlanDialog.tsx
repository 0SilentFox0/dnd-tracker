'use client';

import { useRef } from 'react';
import { useTranslations } from 'next-intl';

import { BattlePlanEditor } from '@/components/battle/plan/BattlePlanEditor';
import { DialogBoundary } from '@/components/battle/scene/BattleBoundaries';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { useBattleSceneData } from '@/lib/hooks/battle';
import type { LeaveRef } from '@/lib/hooks/battles';

interface DmPlanDialogProps {
    open: boolean;
    onOpenChange(open: boolean): void;
    onAddToReserve(): void;
}

/** The plan of the running battle; closing asks about an unsaved edit */
export function DmPlanDialog({
    open,
    onOpenChange,
    onAddToReserve,
}: DmPlanDialogProps) {
    const t = useTranslations('battleDm');

    const { battle, campaignId } = useBattleSceneData();

    const leave: LeaveRef = useRef(null);

    const close = async (then?: () => void) => {
        if (!((await leave.current?.()) ?? true)) return;

        onOpenChange(false);
        then?.();
    };

    return (
        <DialogBoundary open={open} onClose={() => onOpenChange(false)}>
            <ResponsiveDialog
                open={open}
                onOpenChange={(next) =>
                    next ? onOpenChange(true) : void close()
                }
                hud
                size="lg"
                title={t('panel.plan')}
            >
                <BattlePlanEditor
                    campaignId={campaignId}
                    battleId={battle.id}
                    leaveRef={leave}
                    addToReserve={() => void close(onAddToReserve)}
                />
            </ResponsiveDialog>
        </DialogBoundary>
    );
}

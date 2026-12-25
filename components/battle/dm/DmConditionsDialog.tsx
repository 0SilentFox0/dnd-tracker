'use client';

import { ConditionsDialog } from './ConditionsDialog';

import { DialogBoundary } from '@/components/battle/scene/BattleBoundaries';
import { useSystemBattleUi } from '@/components/battle/use-system-battle-ui';
import type { useDmParticipantActions } from '@/lib/hooks/battle';
import type { BattleParticipant } from '@/types/battle';

export function DmConditionsDialog({
    dm,
    participants,
}: {
    dm: ReturnType<typeof useDmParticipantActions>;
    participants: BattleParticipant[] | undefined;
}) {
    const { conditions, systemConditions } = dm;

    const SystemDialog = useSystemBattleUi().ConditionsDialog;

    const sources = (participants ?? [])
        .filter((p) => p.basicInfo.id !== conditions.target?.basicInfo.id)
        .map((p) => ({ id: p.basicInfo.id, name: p.basicInfo.name }));

    return (
        <DialogBoundary
            open={conditions.target?.basicInfo.id}
            onClose={conditions.close}
        >
            {SystemDialog ? (
                <SystemDialog
                    participant={conditions.target}
                    onClose={conditions.close}
                    onSubmit={systemConditions.submit}
                    isPending={systemConditions.isPending}
                />
            ) : (
                <ConditionsDialog
                    participant={conditions.target}
                    standard={conditions.standard}
                    custom={conditions.custom}
                    sources={sources}
                    onClose={conditions.close}
                    onSubmit={conditions.submit}
                    isPending={conditions.isPending}
                />
            )}
        </DialogBoundary>
    );
}

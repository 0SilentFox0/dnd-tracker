'use client';

import { DialogBoundary } from '@/components/battle/scene/BattleBoundaries';
import { useSystemBattleUi } from '@/components/battle/use-system-battle-ui';
import type { useDmParticipantActions } from '@/lib/hooks/battle';

interface ParticipantToolDialogProps {
    dialog: ReturnType<typeof useDmParticipantActions>['toolDialog'];
}

/** The window of a module's participant tile (`participantTools[].Dialog`) */
export function ParticipantToolDialog({
    dialog: { toolId, target, close },
}: ParticipantToolDialogProps) {
    const { participantTools } = useSystemBattleUi();

    const Dialog = participantTools?.find((tool) => tool.id === toolId)?.Dialog;

    return (
        <DialogBoundary open={target?.basicInfo.id} onClose={close}>
            {Dialog && target && (
                <Dialog
                    key={target.basicInfo.id}
                    participant={target}
                    onClose={close}
                />
            )}
        </DialogBoundary>
    );
}

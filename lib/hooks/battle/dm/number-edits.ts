import type { DmParticipantActions } from './useDmParticipantActions';

type Update = (input: {
    participantId: string;
    data: { currentHp: number } | { scales: Record<string, number> };
}) => void;

export const numberEdits = (
    update: Update
): Pick<DmParticipantActions, 'onSetHp' | 'onSetScale'> => ({
    onSetHp: (p, currentHp) =>
        update({ participantId: p.basicInfo.id, data: { currentHp } }),
    onSetScale: (p, scaleId, value) =>
        update({
            participantId: p.basicInfo.id,
            data: { scales: { [scaleId]: value } },
        }),
});

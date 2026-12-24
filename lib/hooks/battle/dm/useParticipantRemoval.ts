import { useTranslations } from 'next-intl';

import type { DmParticipantActions } from '@/lib/hooks/battle/dm/useDmParticipantActions';
import { useConfirm } from '@/lib/hooks/common';
import type { BattleParticipant } from '@/types/battle';

/** Kill, send to the reserve and remove a participant: each runs once the DM has agreed */
export function useParticipantRemoval(
    participant: BattleParticipant,
    {
        onKill,
        onToReserve,
        onRemove,
    }: Pick<DmParticipantActions, 'onKill' | 'onToReserve' | 'onRemove'>
) {
    const t = useTranslations('battleDm.row');

    const tCommon = useTranslations('common.actions');

    const confirm = useConfirm();

    const { name } = participant.basicInfo;

    const ask = async (
        title: string,
        confirmLabel: string,
        destructive: boolean,
        run?: (p: BattleParticipant) => void
    ) => {
        if (await confirm({ title, confirmLabel, destructive }))
            run?.(participant);
    };

    return {
        kill: () => ask(t('killConfirm', { name }), t('kill'), true, onKill),
        toReserve: () =>
            ask(
                t('toReserveConfirm', { name }),
                t('toReserve'),
                false,
                onToReserve
            ),
        remove: () =>
            ask(
                t('removeConfirm', { name }),
                tCommon('delete'),
                true,
                onRemove
            ),
    };
}

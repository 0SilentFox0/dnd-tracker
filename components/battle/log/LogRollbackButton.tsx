'use client';

import { useTranslations } from 'next-intl';
import { Undo2 } from 'lucide-react';

import { HudIconButton } from '@/components/hud';
import {
    useBattleSceneActions,
    useBattleSceneStatus,
} from '@/lib/hooks/battle';
import { useConfirm } from '@/lib/hooks/common';

export function LogRollbackButton({ actionIndex }: { actionIndex: number }) {
    const t = useTranslations('battleDm.log');

    const { rollback } = useBattleSceneActions().actions;

    const { anyPending } = useBattleSceneStatus();

    const confirm = useConfirm();

    return (
        <HudIconButton
            type="button"
            tone="danger"
            className="transition-colors"
            title={t('rollback')}
            aria-label={t('rollback')}
            disabled={anyPending}
            onClick={async () => {
                if (
                    await confirm({
                        title: t('rollbackConfirm'),
                        confirmLabel: t('confirm'),
                    })
                )
                    rollback.mutate({ actionIndex });
            }}
        >
            <Undo2 className="size-3.5" />
        </HudIconButton>
    );
}

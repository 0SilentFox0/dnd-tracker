'use client';

import { useCallback } from 'react';
import { useTranslations } from 'next-intl';

import { useConfirm } from './useConfirm';

/** For a dialog closed by Escape or a backdrop click: asks before typed text is dropped. */
export function useGuardedClose(dirty: boolean, close: () => void) {
    const t = useTranslations('common.confirm');

    const confirm = useConfirm();

    return useCallback(async () => {
        if (
            !dirty ||
            (await confirm({
                title: t('unsavedTitle'),
                confirmLabel: t('leave'),
                destructive: true,
            }))
        )
            close();
    }, [dirty, close, confirm, t]);
}

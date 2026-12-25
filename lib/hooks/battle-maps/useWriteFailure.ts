'use client';

import { useTranslations } from 'next-intl';

import { ApiError } from '@/lib/api/client';
import { useNotify } from '@/lib/hooks/common';
import { discardUploads, isRefused } from '@/lib/hooks/terrain/discard-uploads';
import { errorMessage } from '@/lib/utils/common/error-message';

/** Says why a write of the open map failed; the picture uploaded for it goes only when the server surely did not take it. */
export function useWriteFailure(campaignId: string) {
    const t = useTranslations('maps.editor');

    const notify = useNotify();

    return async (error: unknown, picture?: string) => {
        if (picture && isRefused(error)) await discardUploads(campaignId, [picture]);

        void notify(
            error instanceof ApiError && error.status === 409
                ? t('conflict')
                : errorMessage(error, t('saveFailed'))
        );
    };
}

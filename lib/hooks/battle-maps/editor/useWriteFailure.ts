'use client';

import { useTranslations } from 'next-intl';

import type { MapVersionKey, MapWrites } from './useMapWrites';

import {
    isConflict,
    isRefused,
    useConflictChoice,
    useMounted,
    useNotify,
} from '@/lib/hooks/common';
import { discardUploads } from '@/lib/hooks/terrain/save/discard-uploads';
import { errorMessage } from '@/lib/utils/common/error-message';

interface Failure {
    /** Uploaded for this write; goes only when the server surely did not take it. */
    picture?: string;
    /** Given for a write the user may repeat over a change made elsewhere. */
    overwrite?: {
        writes: MapWrites;
        versions: MapVersionKey[];
        again(): Promise<boolean> | boolean;
    };
}

/** Says why a write of the open map failed; true when the user kept their version and it was saved. */
export function useWriteFailure(campaignId: string) {
    const t = useTranslations('maps.editor');

    const notify = useNotify();

    const choose = useConflictChoice();

    const open = useMounted();

    const say = (error: unknown) =>
        void notify(
            isConflict(error)
                ? t('conflict')
                : errorMessage(error, t('saveFailed'))
        );

    return async (
        error: unknown,
        { picture, overwrite }: Failure = {}
    ): Promise<boolean> => {
        if (picture && isRefused(error))
            await discardUploads(campaignId, [picture]);

        if (!overwrite || !isConflict(error) || !open.current) {
            say(error);

            return false;
        }

        const choice = await choose({
            title: t('workspaceTitle'),
            description: t('conflict'),
        });

        if (choice === 'theirs') overwrite.writes.reload();

        if (choice !== 'mine') return false;

        try {
            await overwrite.writes.rebase(overwrite.versions);
        } catch (failed) {
            say(failed);

            return false;
        }

        return overwrite.again();
    };
}

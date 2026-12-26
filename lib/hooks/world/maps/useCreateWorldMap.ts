'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import type { useNewMapAttach } from './useNewMapAttach';
import { useWorldMapUpload } from './useWorldMapUpload';

import { useNotify, useSingleFlight } from '@/lib/hooks/common';
import type { WorldEditorCtx } from '@/lib/hooks/world/types';
import { errorMessage } from '@/lib/utils/common/error-message';

interface Options {
    ctx: Pick<WorldEditorCtx, 'campaignId' | 'editor' | 'openMap'>;
    file: File | null;
    name: string;
    parentMarkerId: string | undefined;
    attach: ReturnType<typeof useNewMapAttach>;
    onCreated(): void;
}

/** Upload, attach point and map as one submit. */
export function useCreateWorldMap({
    ctx,
    file,
    name,
    parentMarkerId,
    attach,
    onCreated,
}: Options) {
    const { campaignId, editor, openMap } = ctx;

    const { upload, discard, uploading } = useWorldMapUpload(campaignId);

    const notify = useNotify();

    const t = useTranslations('world');

    const [error, setError] = useState<string | null>(null);

    const [submitting, setSubmitting] = useState(false);

    const once = useSingleFlight();

    const create = async (file: File) => {
        let image;

        setError(null);

        try {
            image = await upload(file);
        } catch (err) {
            void notify(errorMessage(err, t('errors.uploadFailed')));

            return;
        }

        let target: Awaited<ReturnType<typeof attach.resolve>> | undefined;

        try {
            target = await attach.resolve(name.trim());

            const created = await editor.map.create.mutateAsync({
                name: name.trim(),
                ...image,
                parentMarkerId: parentMarkerId ?? target.markerId,
            });

            onCreated();
            openMap(created.id);
        } catch (err) {
            setError(errorMessage(err, t('errors.createMap')));
            void discard(image.imageUrl);

            if (target?.created && target.markerId)
                void attach.release(target.markerId);
        }
    };

    const submit = async () => {
        if (!file || !name.trim()) return;

        await once(async () => {
            setSubmitting(true);

            try {
                await create(file);
            } finally {
                setSubmitting(false);
            }
        });
    };

    return {
        submit,
        error,
        busy: submitting || uploading || editor.map.create.isPending,
    };
}

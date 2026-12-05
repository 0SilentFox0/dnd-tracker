'use client';

import { useCallback, useState } from 'react';
import { useTranslations } from 'next-intl';

import { discardWorldMapUpload, uploadLocationImage } from '@/lib/api/world';
import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    LOCATION_BANNER_MAX_EDGE_PX,
    LOCATION_BANNER_UPLOAD_QUALITY,
    LOCATION_IMAGE_MAX_EDGE_PX,
    WORLD_MAP_MAX_PIXELS,
    WORLD_MAP_UPLOAD_QUALITY,
} from '@/lib/constants/world';
import {
    ImageResizeError,
    resizeImageToBlob,
} from '@/lib/utils/common/image-resize';

export type LocationImageKind = 'banner' | 'inline';

const LIMITS = {
    banner: [LOCATION_BANNER_MAX_EDGE_PX, LOCATION_BANNER_UPLOAD_QUALITY],
    inline: [LOCATION_IMAGE_MAX_EDGE_PX, WORLD_MAP_UPLOAD_QUALITY],
} as const;

export function useLocationImageUpload(campaignId: string) {
    const t = useTranslations();

    const [uploading, setUploading] = useState(false);

    const upload = useCallback(
        async (file: File, kind: LocationImageKind): Promise<string> => {
            if (!file.type.startsWith('image/'))
                throw new Error(t('world.errors.chooseImage'));

            const [edge, quality] = LIMITS[kind];

            setUploading(true);

            try {
                const blob = await resizeImageToBlob(
                    file,
                    edge,
                    quality,
                    WORLD_MAP_MAX_PIXELS
                ).catch((e: unknown) => {
                    throw e instanceof ImageResizeError
                        ? new Error(t(e.key))
                        : e;
                });

                return await uploadLocationImage(campaignId, blob, (message) =>
                    t(API_ERRORS.IMAGE_UPLOAD_FAILED, { message })
                );
            } finally {
                setUploading(false);
            }
        },
        [campaignId, t]
    );

    const discard = useCallback(
        (url: string) =>
            discardWorldMapUpload(campaignId, url).catch(() => undefined),
        [campaignId]
    );

    return { upload, discard, uploading };
}

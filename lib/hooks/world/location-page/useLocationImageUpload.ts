'use client';

import { useCallback, useState } from 'react';
import { useTranslations } from 'next-intl';

import {
    uploadCampaignLoreImage,
    uploadLocationImage,
    uploadSpellProfileImage,
    uploadUnitProfileImage,
} from '@/lib/api/world';
import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    LOCATION_BANNER_MAX_EDGE_PX,
    LOCATION_BANNER_UPLOAD_QUALITY,
    LOCATION_IMAGE_MAX_EDGE_PX,
    WORLD_MAP_MAX_PIXELS,
    WORLD_MAP_UPLOAD_QUALITY,
} from '@/lib/constants/campaign/world';
import {
    ImageResizeError,
    resizeImageToBlob,
} from '@/lib/utils/common/browser/image-resize';

export type LocationImageKind = 'banner' | 'inline';

export type RichImageTarget =
    | 'location'
    | 'unitProfile'
    | 'spellProfile'
    | 'campaignLore';

// read per call: a test mock of the api module may carry only one of these
const sender = (target: RichImageTarget) => {
    if (target === 'unitProfile') return uploadUnitProfileImage;

    if (target === 'spellProfile') return uploadSpellProfileImage;

    return target === 'campaignLore'
        ? uploadCampaignLoreImage
        : uploadLocationImage;
};

const LIMITS = {
    banner: [LOCATION_BANNER_MAX_EDGE_PX, LOCATION_BANNER_UPLOAD_QUALITY],
    inline: [LOCATION_IMAGE_MAX_EDGE_PX, WORLD_MAP_UPLOAD_QUALITY],
} as const;

export function useLocationImageUpload(
    campaignId: string,
    target: RichImageTarget = 'location'
) {
    const t = useTranslations();

    const [uploading, setUploading] = useState(false);

    const upload = useCallback(
        async (file: File, kind: LocationImageKind): Promise<string> => {
            if (!file.type.startsWith('image/'))
                throw new Error(t('richPage.editor.chooseImage'));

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

                return await sender(target)(campaignId, blob, (message) =>
                    t(API_ERRORS.IMAGE_UPLOAD_FAILED, { message })
                );
            } finally {
                setUploading(false);
            }
        },
        [campaignId, target, t]
    );

    return { upload, uploading };
}

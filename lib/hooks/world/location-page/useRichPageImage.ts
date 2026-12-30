'use client';

import { useMemo } from 'react';

import {
    type RichImageTarget,
    useLocationImageUpload,
} from './useLocationImageUpload';

export function useRichPageImage(
    campaignId: string,
    target: RichImageTarget = 'location'
) {
    const { upload, uploading } = useLocationImageUpload(campaignId, target);

    return useMemo(
        () => ({
            upload: (file: File) => upload(file, 'inline'),
            uploading,
        }),
        [upload, uploading]
    );
}

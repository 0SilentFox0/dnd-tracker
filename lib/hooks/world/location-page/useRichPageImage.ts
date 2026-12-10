'use client';

import { useMemo } from 'react';

import { useLocationImageUpload } from './useLocationImageUpload';

export function useRichPageImage(
    campaignId: string,
    target: 'location' | 'unitProfile' | 'spellProfile' = 'location'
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

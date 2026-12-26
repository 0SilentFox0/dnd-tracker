'use client';

import { useRef, useState } from 'react';

import { diceStyleApi } from '@/lib/api/dice-style';
import {
    USER_DICE_IMAGE_SIZE,
    type UserDiceImageContentType,
} from '@/lib/constants/media/dice-style';
import {
    AVATAR_SOURCE_TYPES,
    MAX_AVATAR_SOURCE_BYTES,
} from '@/lib/constants/platform/profile';
import { YEAR_CACHE_SECONDS } from '@/lib/constants/platform/storage';
import { useNotify } from '@/lib/hooks/common';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { createClient } from '@/lib/supabase/client';
import { asNetworkError } from '@/lib/utils/api/network-error';
import {
    cropSquareToBlob,
    ImageResizeError,
} from '@/lib/utils/common/browser/image-resize';

const isSourceType = (type: string) =>
    (AVATAR_SOURCE_TYPES as readonly string[]).includes(type);

export function useDiceImageUpload() {
    const t = useTranslator('common');

    const tRoot = useTranslator();

    const notify = useNotify();

    const [pending, setPending] = useState(false);

    const lock = useRef(false);

    const upload = async (file: File): Promise<string | null> => {
        if (!isSourceType(file.type)) {
            void notify(t('profile.avatar.badType'));

            return null;
        }

        if (file.size > MAX_AVATAR_SOURCE_BYTES) {
            void notify(t('profile.avatar.tooLarge'));

            return null;
        }

        if (lock.current) return null;

        lock.current = true;
        setPending(true);

        try {
            const blob = await cropSquareToBlob(file, USER_DICE_IMAGE_SIZE);

            const ticket = await diceStyleApi.imageTicket(
                blob.type as UserDiceImageContentType
            );

            const { error } = await createClient()
                .storage.from(ticket.bucket)
                .uploadToSignedUrl(ticket.path, ticket.token, blob, {
                    contentType: blob.type,
                    cacheControl: YEAR_CACHE_SECONDS,
                });

            if (error) throw asNetworkError(error);

            await diceStyleApi.commitImage(ticket.publicUrl);

            return ticket.publicUrl;
        } catch (err) {
            console.error('dice image', err);
            void notify(
                err instanceof ImageResizeError
                    ? tRoot(err.key)
                    : t('profile.avatar.failed')
            );

            return null;
        } finally {
            lock.current = false;
            setPending(false);
        }
    };

    return { upload, pending };
}

import { type ChangeEvent, useRef } from 'react';
import { useTranslations } from 'next-intl';

import { useNotify } from '@/lib/hooks/common/confirm/useNotify';
import { resizeImageToDataUrl } from '@/lib/utils/common/browser/image-resize';

const MAX_SIZE_BYTES = 3 * 1024 * 1024;

const MAX_RESIZABLE_SIZE_BYTES = 15 * 1024 * 1024;

const ACCEPT = 'image/jpeg,image/png,image/webp,image/gif';

/** Hidden file input plus the button that opens it; the picked image comes back as a data URL */
export function useImageFile({
    onChange,
    maxSide,
}: {
    onChange: (dataUrl: string) => void;
    maxSide?: number;
}) {
    const t = useTranslations('common.ui');

    const notify = useNotify();

    const ref = useRef<HTMLInputElement>(null);

    const read = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];

        e.target.value = '';

        if (!file) return;

        const limit = maxSide ? MAX_RESIZABLE_SIZE_BYTES : MAX_SIZE_BYTES;

        if (file.size > limit) {
            void notify(t('imageTooLarge', { mb: limit / 1024 / 1024 }));

            return;
        }

        if (maxSide) {
            resizeImageToDataUrl(file, maxSide).then(
                onChange,
                () => void notify(t('imageProcessFailed'))
            );

            return;
        }

        const reader = new FileReader();

        reader.onload = () => onChange(reader.result as string);
        reader.readAsDataURL(file);
    };

    return {
        input: {
            ref,
            type: 'file',
            accept: ACCEPT,
            className: 'hidden',
            onChange: read,
        } as const,
        open: () => ref.current?.click(),
    };
}

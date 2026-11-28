'use client';

import { useTranslations } from 'next-intl';

import type { ActionFormProps } from './types';

import { ImageUpload } from '@/components/common/fields/ImageUpload';

export function BackgroundAction({
    action,
    onChange,
}: ActionFormProps<'background'>) {
    const t = useTranslations('battlePlan');

    return (
        <ImageUpload
            value={action.url}
            onChange={(url) => onChange({ ...action, url })}
            label={t('editor.background')}
            maxSide={2400}
            allowFile
        />
    );
}

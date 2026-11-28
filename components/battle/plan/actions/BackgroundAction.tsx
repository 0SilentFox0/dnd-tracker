'use client';

import { useTranslations } from 'next-intl';

import type { ActionFormProps } from './types';

import { ImageUpload } from '@/components/common/fields/ImageUpload';
import { SelectField } from '@/components/ui/select-field';
import { useMapBackgroundPicker } from '@/lib/hooks/battle-maps';

export function BackgroundAction({
    action,
    campaignId,
    onChange,
}: ActionFormProps<'background'>) {
    const t = useTranslations('battlePlan');

    const library = useMapBackgroundPicker(campaignId);

    const fromLibrary = (mapId: string) => {
        const url = library.pick(mapId);

        if (url) onChange({ ...action, url });
    };

    return (
        <div className="grid gap-2">
            <ImageUpload
                value={action.url}
                onChange={(url) => onChange({ ...action, url })}
                label={t('editor.background')}
                maxSide={2400}
                allowFile
            />
            {library.maps.length > 0 && (
                <SelectField
                    aria-label={t('editor.backgroundFromLibrary')}
                    value=""
                    placeholder={t('editor.pickMap')}
                    options={library.maps.map((m) => ({
                        value: m.id,
                        label: m.name,
                    }))}
                    onValueChange={fromLibrary}
                />
            )}
        </div>
    );
}

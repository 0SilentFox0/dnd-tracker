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

    const fromLibrary = async (mapId: string) => {
        const url = await library.pick(mapId);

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
                <div className="grid gap-1">
                    <SelectField
                        aria-label={t('editor.backgroundFromLibrary')}
                        value=""
                        placeholder={t('editor.pickMap')}
                        disabled={library.isPending}
                        options={library.maps.map((m) => ({
                            value: m.id,
                            label: m.name,
                        }))}
                        onValueChange={fromLibrary}
                    />
                    {library.failed && (
                        <p role="alert" className="text-sm text-hud-crimson-fg">
                            {t('editor.mapNoBackground')}
                        </p>
                    )}
                </div>
            )}
        </div>
    );
}

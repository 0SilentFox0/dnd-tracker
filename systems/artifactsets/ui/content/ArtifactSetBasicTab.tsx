'use client';

import { useTranslations } from 'next-intl';

import { ImageUpload } from '@/components/common/fields/ImageUpload';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { useArtifactSetForm } from '@/systems/artifactsets/hooks';

export function ArtifactSetBasicTab({
    form: { data, set },
}: {
    form: ReturnType<typeof useArtifactSetForm>['form'];
}) {
    const t = useTranslations('artifacts.sets.form');

    return (
        <div className="space-y-5">
            <div className="space-y-2">
                <Label htmlFor="set-name">{t('name')}</Label>
                <Input
                    id="set-name"
                    value={data.name}
                    onChange={(e) => set('name', e.target.value)}
                    required
                    maxLength={120}
                    placeholder={t('namePlaceholder')}
                />
            </div>

            <div className="space-y-2">
                <Label htmlFor="set-desc">{t('description')}</Label>
                <Textarea
                    id="set-desc"
                    value={data.description}
                    onChange={(e) => set('description', e.target.value)}
                    rows={2}
                    placeholder={t('descriptionPlaceholder')}
                />
            </div>

            <div className="space-y-2">
                <ImageUpload
                    value={data.icon}
                    onChange={(v) => set('icon', v)}
                    label={t('icon')}
                    fallbackText={data.name}
                />
                <p className="text-xs text-muted-foreground">
                    {t('iconHint')}
                </p>
            </div>

            <div className="ds-fields">
                <div className="space-y-2">
                    <Label htmlFor="set-bonus-name">
                        {t('bonusName')}
                    </Label>
                    <Input
                        id="set-bonus-name"
                        value={data.bonusName}
                        onChange={(e) =>
                            set('bonusName', e.target.value)
                        }
                        placeholder={t('bonusNamePlaceholder')}
                    />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="set-bonus-desc">
                        {t('bonusDescription')}
                    </Label>
                    <Textarea
                        id="set-bonus-desc"
                        value={data.bonusDescription}
                        onChange={(e) =>
                            set('bonusDescription', e.target.value)
                        }
                        rows={2}
                    />
                </div>
            </div>
        </div>
    );
}

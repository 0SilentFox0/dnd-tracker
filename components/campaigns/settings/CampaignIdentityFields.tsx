import { useTranslations } from 'next-intl';

import { ImageUpload } from '@/components/common/fields/ImageUpload';
import { HudSection } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { LabeledInput } from '@/components/ui/labeled-input';
import { Textarea } from '@/components/ui/textarea';
import type { CampaignSettingsForm } from '@/lib/hooks/campaigns';

export function CampaignIdentityFields({
    form: { fields, set, pending },
}: {
    form: CampaignSettingsForm;
}) {
    const t = useTranslations('campaigns');

    return (
        <HudSection title={t('settings.campaign')} panel>
            <div className="space-y-4">
                <div className="space-y-2">
                    <ImageUpload
                        value={fields.coverImage ?? ''}
                        onChange={(value) => set('coverImage', value || null)}
                        label={t('settings.coverImage')}
                        fallbackText={fields.name}
                        maxSide={1600}
                    />
                    <p className="text-xs text-hud-muted">
                        {t('settings.coverImageHint')}
                    </p>
                    {fields.coverImage && (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => set('coverImage', null)}
                            disabled={pending}
                        >
                            {t('settings.useDefaultCover')}
                        </Button>
                    )}
                </div>
                <LabeledInput
                    id="campaign-name"
                    label={t('settings.name')}
                    value={fields.name}
                    onChange={(e) => set('name', e.target.value)}
                    disabled={pending}
                />
                <div className="space-y-2">
                    <Label htmlFor="campaign-description">
                        {t('settings.descriptionLabel')}
                    </Label>
                    <Textarea
                        id="campaign-description"
                        value={fields.description}
                        onChange={(e) => set('description', e.target.value)}
                        disabled={pending}
                        rows={3}
                    />
                </div>
            </div>
        </HudSection>
    );
}

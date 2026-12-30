'use client';

import { useTranslations } from 'next-intl';

import { Label } from '@/components/ui/label';
import { LabeledInput } from '@/components/ui/labeled-input';
import { Textarea } from '@/components/ui/textarea';

export interface NewCampaignDetails {
    name: string;
    description: string;
}

export function NewCampaignFields({
    value,
    onChange,
    namePlaceholder,
}: {
    value: NewCampaignDetails;
    onChange: (next: NewCampaignDetails) => void;
    namePlaceholder: string | undefined;
}) {
    const t = useTranslations('campaigns');

    return (
        <div className="space-y-4">
            <LabeledInput
                id="name"
                label={t('form.name')}
                value={value.name}
                onChange={(e) => onChange({ ...value, name: e.target.value })}
                required
                maxLength={100}
                placeholder={namePlaceholder ?? t('form.namePlaceholder')}
            />
            <div>
                <Label htmlFor="description">{t('form.description')}</Label>
                <Textarea
                    id="description"
                    value={value.description}
                    onChange={(e) =>
                        onChange({ ...value, description: e.target.value })
                    }
                    placeholder={t('form.descriptionPlaceholder')}
                    rows={3}
                />
            </div>
        </div>
    );
}

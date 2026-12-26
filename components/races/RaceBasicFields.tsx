'use client';

import { useTranslations } from 'next-intl';

import type { RaceFormTabsInput } from './useRaceFormTabs';

import { ColorField } from '@/components/common/fields/ColorField';
import { ImageUpload } from '@/components/common/fields/ImageUpload';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

type Form = RaceFormTabsInput['form'];

export function RaceIdentityFields({
    form: { data: formData, set: setFormData },
    compact,
}: {
    form: Form;
    compact: boolean;
}) {
    const t = useTranslations('races');

    return (
        <>
            <div className="space-y-2">
                <Label htmlFor="name">
                    {compact ? t('form.nameRequired') : t('form.name')}
                </Label>
                <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) =>
                        setFormData((prev) => ({
                            ...prev,
                            name: e.target.value,
                        }))
                    }
                    required
                    placeholder={
                        compact ? t('form.namePlaceholder') : undefined
                    }
                />
            </div>

            <ImageUpload
                value={formData.icon ?? ''}
                onChange={(v) => setFormData((prev) => ({ ...prev, icon: v }))}
                label={t('form.icon')}
                fallbackText={formData.name}
                allowFile={false}
            />

            <ColorField
                id="race-color"
                label={t('form.color')}
                value={formData.color ?? ''}
                onChange={(color) =>
                    setFormData((prev) => ({ ...prev, color }))
                }
                description={t('form.colorDescription')}
            />
        </>
    );
}

export function RacePassiveField({
    form: { data: formData, set: setFormData },
}: {
    form: Form;
}) {
    const t = useTranslations('races');

    return (
        <div className="ds-span space-y-2">
            <Label htmlFor="passiveDescription">
                {t('form.passiveDescription')}
            </Label>
            <Textarea
                id="passiveDescription"
                value={formData.passiveAbility?.description || ''}
                onChange={(e) =>
                    setFormData((prev) => ({
                        ...prev,
                        passiveAbility: {
                            ...prev.passiveAbility,
                            description: e.target.value,
                            statImprovements:
                                prev.passiveAbility?.statImprovements || '',
                            statModifiers:
                                prev.passiveAbility?.statModifiers || {},
                        },
                    }))
                }
                placeholder={t('form.passivePlaceholder')}
                rows={3}
            />
        </div>
    );
}

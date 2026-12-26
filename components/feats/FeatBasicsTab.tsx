'use client';

import type { ComponentType } from 'react';
import { useTranslations } from 'next-intl';

import { FeatIdentitySection } from './FeatIdentitySection';
import { FeatPrerequisiteSection } from './FeatPrerequisiteSection';

import { HudSection } from '@/components/hud/form';
import type { FeatPrerequisiteFieldsProps } from '@/components/systems/types';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { FeatEntryForm } from '@/types/content/feats';

export interface FeatSectionProps {
    data: FeatEntryForm;
    patch: (next: Partial<FeatEntryForm>) => void;
    advancement: boolean;
}

export function FeatBasicsTab({
    form: { data, set },
    advancement,
    Fields,
}: {
    Fields?: ComponentType<FeatPrerequisiteFieldsProps>;
    form: {
        data: FeatEntryForm;
        set: React.Dispatch<React.SetStateAction<FeatEntryForm>>;
    };
    advancement: boolean;
}) {
    const t = useTranslations('feats');

    const patch = (next: Partial<FeatEntryForm>) =>
        set((prev) => ({ ...prev, ...next }));

    return (
        <>
            <FeatIdentitySection
                data={data}
                patch={patch}
                advancement={advancement}
            />
            <FeatPrerequisiteSection
                Fields={Fields}
                data={data}
                patch={patch}
                advancement={advancement}
            />
            <HudSection title={t('form.description')}>
                <div className="ds-fields">
                    <div className="ds-span space-y-2">
                        <Label htmlFor="feat-description" className="sr-only">
                            {t('form.description')}
                        </Label>
                        <Textarea
                            id="feat-description"
                            rows={6}
                            value={data.description ?? ''}
                            onChange={(e) =>
                                patch({ description: e.target.value || null })
                            }
                        />
                    </div>
                </div>
            </HudSection>
        </>
    );
}

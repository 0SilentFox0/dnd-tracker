'use client';

import { useTranslations } from 'next-intl';

import { FeatIdentitySection } from './FeatIdentitySection';
import { FeatPrerequisiteSection } from './FeatPrerequisiteSection';

import { HudSection } from '@/components/hud/form';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { FeatFormData } from '@/types/choices';

export interface FeatSectionProps {
    data: FeatFormData;
    patch: (next: Partial<FeatFormData>) => void;
    advancement: boolean;
}

export function FeatBasicsTab({
    form: { data, set },
    advancement,
}: {
    form: {
        data: FeatFormData;
        set: React.Dispatch<React.SetStateAction<FeatFormData>>;
    };
    advancement: boolean;
}) {
    const t = useTranslations('feats');

    const patch = (next: Partial<FeatFormData>) =>
        set((prev) => ({ ...prev, ...next }));

    return (
        <>
            <FeatIdentitySection
                data={data}
                patch={patch}
                advancement={advancement}
            />
            <FeatPrerequisiteSection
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

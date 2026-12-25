'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { IconUrlField } from '@/components/common/fields/IconUrlField';
import { HudSection } from '@/components/hud/form';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { useArtifactForm } from '@/lib/hooks/artifacts/form';

export type ArtifactFields = ReturnType<typeof useArtifactForm>['form'];

export function ArtifactStorySections({
    form: { data, set },
    iconHint,
}: {
    form: ArtifactFields;
    iconHint: ReactNode;
}) {
    const t = useTranslations('artifacts.form');

    return (
        <>
            <HudSection title={t('sections.story')}>
                <div className="ds-span space-y-2">
                    <Label htmlFor="artifact-description" className="sr-only">
                        {t('description')}
                    </Label>
                    <Textarea
                        id="artifact-description"
                        value={data.description}
                        onChange={(e) => set('description', e.target.value)}
                        placeholder={t('descriptionPlaceholder')}
                        rows={3}
                    />
                </div>
            </HudSection>

            <HudSection title={t('sections.appearance')}>
                <div className="space-y-2">
                    <IconUrlField
                        id="artifact-icon"
                        label={t('icon')}
                        value={data.icon}
                        onChange={(v) => set('icon', v)}
                        fallbackText={data.name}
                    />
                    <p className="text-xs text-muted-foreground">{iconHint}</p>
                </div>
            </HudSection>
        </>
    );
}

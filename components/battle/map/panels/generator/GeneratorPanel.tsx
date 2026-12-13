'use client';

import { useTranslations } from 'next-intl';

import { GeneratorFields } from './GeneratorFields';

import { OnboardingHint } from '@/components/onboarding/OnboardingHint';
import { Button } from '@/components/ui/button';
import type { MapGenerator } from '@/lib/hooks/battle-maps';

export function GeneratorPanel({
    generator,
    accept,
    onCancel,
}: {
    generator: MapGenerator;
    accept: { label: string; pending: boolean; onAccept: () => void };
    onCancel: () => void;
}) {
    const t = useTranslations('maps.generator');

    const { scene, issues } = generator.draft;

    return (
        <div className="space-y-4">
            <h3 className="hud-label">{t('title')}</h3>
            <OnboardingHint id="dm.map-generator" />
            <GeneratorFields generator={generator} />
            {issues.length > 0 && (
                <ul role="alert" className="space-y-1 text-sm text-destructive">
                    {issues.map(({ code }) => (
                        <li key={code}>{t(`issues.${code}`)}</li>
                    ))}
                </ul>
            )}
            <div className="flex flex-wrap gap-2">
                <Button
                    type="button"
                    disabled={!scene || accept.pending}
                    onClick={accept.onAccept}
                >
                    {accept.label}
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    disabled={accept.pending}
                    onClick={onCancel}
                >
                    {t('cancel')}
                </Button>
            </div>
        </div>
    );
}

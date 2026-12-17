'use client';

import { useTranslations } from 'next-intl';
import { ArrowLeft } from 'lucide-react';

import { GeneratorFields } from './GeneratorFields';

import { OnboardingHint } from '@/components/onboarding/OnboardingHint';
import { GeneratedThumbnail } from '@/components/terrain/battle/GeneratedThumbnail';
import { Button } from '@/components/ui/button';
import type { MapGenerator } from '@/lib/hooks/battle-maps/useMapGenerator';

export function GeneratorPanel({
    generator,
    accept,
    onCancel,
    showPreview = true,
}: {
    generator: MapGenerator;
    accept: { label: string; pending: boolean; onAccept: () => void };
    onCancel: () => void;
    /** false when the host already shows a larger preview */
    showPreview?: boolean;
}) {
    const t = useTranslations('maps.generator');

    const { generated, issues } = generator.draft;

    const unplayable = !!generated && !generated.playable;

    return (
        <div className="space-y-4">
            <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={accept.pending}
                onClick={onCancel}
            >
                <ArrowLeft aria-hidden="true" className="mr-2 h-4 w-4" />
                {t('back')}
            </Button>
            <h3 className="hud-label">{t('title')}</h3>
            <OnboardingHint id="dm.map-generator" />
            <GeneratorFields generator={generator} />
            {showPreview && generated && <GeneratedThumbnail generated={generated} />}
            {issues.length > 0 && (
                <ul role="alert" className="space-y-1 text-sm text-destructive">
                    {issues.map(({ code }) => (
                        <li key={code}>{t(`issues.${code}`)}</li>
                    ))}
                </ul>
            )}
            {unplayable && (
                <p role="alert" className="text-sm text-destructive">
                    {t('issues.unplayable')}
                </p>
            )}
            <div className="flex flex-wrap gap-2">
                <Button
                    type="button"
                    disabled={!generated || unplayable || accept.pending}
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

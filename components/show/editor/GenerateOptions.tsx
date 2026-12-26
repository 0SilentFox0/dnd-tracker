'use client';

import { useTranslations } from 'next-intl';

import { SelectField } from '@/components/ui/select-field';
import {
    AI_IMAGE_ASPECTS,
    AI_PROVIDER_LABELS,
    type AiImageAspect,
    type AiProvider,
} from '@/lib/constants/platform/ai';
import type { useSlideGeneration } from '@/lib/hooks/show';

export function GenerateOptions({
    form: {
        aspect,
        setAspect,
        providers,
        option,
        setProvider,
        model,
        setModel,
    },
    disabled,
}: {
    form: ReturnType<typeof useSlideGeneration>['form'];
    disabled: boolean;
}) {
    const t = useTranslations('show');

    return (
        <div className="grid gap-2 sm:grid-cols-3">
            <SelectField
                aria-label={t('generate.aspect')}
                value={aspect}
                onValueChange={(v) => setAspect(v as AiImageAspect)}
                options={AI_IMAGE_ASPECTS.map((a) => ({ value: a, label: a }))}
                disabled={disabled}
            />
            <SelectField
                aria-label={t('generate.provider')}
                value={option?.provider ?? ''}
                onValueChange={(v) => setProvider(v as AiProvider)}
                options={providers.map((p) => ({
                    value: p.provider,
                    label: AI_PROVIDER_LABELS[p.provider],
                }))}
                disabled={disabled}
            />
            <SelectField
                aria-label={t('generate.model')}
                value={model?.id ?? ''}
                onValueChange={setModel}
                options={(option?.models ?? []).map((m) => ({
                    value: m.id,
                    label: m.label,
                }))}
                disabled={disabled}
            />
        </div>
    );
}

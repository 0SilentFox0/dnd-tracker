'use client';

import { type FormEvent, useState } from 'react';
import { useTranslations } from 'next-intl';

import { CareerTierFields } from './CareerTierFields';

import { HudForm, HudSection, type HudTab } from '@/components/hud/form';
import { Input } from '@/components/ui/input';
import { FormField } from '@/components/ui/labeled-input';
import { useFeats } from '@/lib/hooks/systems-kit';
import { errorMessage } from '@/lib/utils/common/error-message';
import type { useCareerForm } from '@/systems/wfrpcareers/hooks';
import type { CareerTierDef } from '@/systems/wfrpcareers/rules/types';

export interface CareerFormProps {
    formId: string;
    campaignId: string;
    editor: ReturnType<typeof useCareerForm>;
    onDone: () => void;
}

export function CareerForm({
    formId,
    campaignId,
    editor,
    onDone,
}: CareerFormProps) {
    const t = useTranslations('wfrpCareers.form');

    const tc = useTranslations('common.tabs');

    const feats = useFeats(campaignId);

    const { form, save } = editor;

    const [error, setError] = useState<string | null>(null);

    const patchTier = (index: number, patch: Partial<CareerTierDef>) =>
        form.set((d) => ({
            ...d,
            tiers: d.tiers.map((tier, i) =>
                i === index ? { ...tier, ...patch } : tier
            ),
        }));

    const onSubmit = async (e: FormEvent) => {
        e.preventDefault();

        if (!form.data.name.trim()) return setError(t('nameRequired'));

        if (form.data.tiers.some((tier) => !tier.name.trim()))
            return setError(t('tierNameRequired'));

        setError(null);

        try {
            await save();
            onDone();
        } catch (err) {
            setError(errorMessage(err, t('saveFailed')));
        }
    };

    const basic = (
        <HudSection title={t('sections.identity')}>
            <div className="ds-fields">
                <FormField label={t('name')} htmlFor="career-name" required>
                    <Input
                        id="career-name"
                        className="min-h-11"
                        value={form.data.name}
                        onChange={(e) =>
                            form.set((d) => ({ ...d, name: e.target.value }))
                        }
                    />
                </FormField>
                <FormField label={t('class')} htmlFor="career-class">
                    <Input
                        id="career-class"
                        className="min-h-11"
                        value={form.data.class ?? ''}
                        onChange={(e) =>
                            form.set((d) => ({
                                ...d,
                                class: e.target.value || null,
                            }))
                        }
                    />
                </FormField>
            </div>
        </HudSection>
    );

    const tabs: HudTab[] = [
        { id: 'basic', label: tc('basic'), content: basic },
        ...form.data.tiers.map((tier, index) => ({
            id: `tier-${index}`,
            label: t('tier', { n: index + 1 }),
            content: (
                <CareerTierFields
                    index={index}
                    tier={tier}
                    feats={feats.data ?? []}
                    onChange={(patch) => patchTier(index, patch)}
                />
            ),
        })),
    ];

    return (
        <HudForm
            id={formId}
            onSubmit={(e) => void onSubmit(e)}
            tabs={tabs}
            tabStyles={{ variant: 'rail', content: 'hud-form-panel' }}
            error={error}
        />
    );
}

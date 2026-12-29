'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { TemplatePicker } from '@/components/campaigns/templates/TemplatePicker';
import { HudForm, HudFormPage, HudSection } from '@/components/hud/form';
import { LazyPresetPicker } from '@/components/rules/presets/LazyPresetPicker';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { LabeledInput } from '@/components/ui/labeled-input';
import { Textarea } from '@/components/ui/textarea';
import {
    useCreateCampaign,
    useImportCampaign,
    useTemplateSelection,
} from '@/lib/hooks/campaigns';
import { useFormGuard, useNavigateFresh, useNotify } from '@/lib/hooks/common';
import { errorMessage } from '@/lib/utils/common/error-message';
import type { RulePresetId } from '@/lib/utils/rules/presets/ids';
import { moduleCatalog } from '@/lib/utils/rules/systems/catalog';

/** Opens the new campaign, or says why there is none */
function useCreationOutcome() {
    const t = useTranslations('campaigns');

    const notify = useNotify();

    const navigateFresh = useNavigateFresh();

    return {
        onSuccess: (campaign: { id: string; warnings?: string[] }) => {
            navigateFresh(`/campaigns/${campaign.id}`);

            if (campaign.warnings?.length)
                void notify(
                    t('form.warnings', { count: campaign.warnings.length })
                );
        },
        onError: (e: unknown) =>
            void notify(errorMessage(e, t('form.createFailed'))),
    };
}

export function NewCampaignForm() {
    const t = useTranslations('campaigns');

    const tc = useTranslations('common');

    const outcome = useCreationOutcome();

    const [formData, setFormData] = useState({
        name: '',
        description: '',
    });

    const {
        selection,
        setSelection,
        name: templateName,
        system: templateSystem,
        isLoading: templatesLoading,
    } = useTemplateSelection();

    const defaultSystem = moduleCatalog().presets[0]?.key;

    const needsSystem = !selection.file && !selection.templateId;

    const [rulesPreset, setRulesPreset] = useState<RulePresetId>();

    // an imported file brings its rules as they are
    const presetSystem =
        selection.file || templatesLoading
            ? undefined
            : needsSystem
              ? defaultSystem
              : templateSystem;

    const create = useCreateCampaign();

    const importCampaign = useImportCampaign();

    const loading = create.isPending || importCampaign.isPending;

    useFormGuard(
        !!(
            formData.name ||
            formData.description ||
            selection.file ||
            rulesPreset
        ),
        create.isSuccess || importCampaign.isSuccess
    );

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        if (selection.file) {
            importCampaign.mutate(
                { name: formData.name, bundle: selection.file.bundle },
                outcome
            );

            return;
        }

        create.mutate(
            {
                ...formData,
                templateId: selection.templateId ?? undefined,
                contentLocale: selection.contentLocale,
                ...(needsSystem &&
                    defaultSystem && { system: { key: defaultSystem } }),
                ...(presetSystem && rulesPreset && { rulesPreset }),
            },
            outcome
        );
    };

    return (
        <HudFormPage
            className="max-w-6xl after:hidden!"
            header={{ title: t('form.title'), aside: t('form.aside') }}
        >
            <HudForm
                id="campaign-form"
                onSubmit={handleSubmit}
                actions={
                    <>
                        <Button type="button" variant="outline" asChild>
                            <Link href="/campaigns">
                                {tc('actions.cancel')}
                            </Link>
                        </Button>
                        <Button
                            type="submit"
                            disabled={loading || templatesLoading}
                        >
                            {loading
                                ? tc('actions.creating')
                                : t('form.submit')}
                        </Button>
                    </>
                }
            >
                <HudSection title={t('form.campaign')}>
                    <div className="space-y-4">
                        <LabeledInput
                            id="name"
                            label={t('form.name')}
                            value={formData.name}
                            onChange={(e) =>
                                setFormData({
                                    ...formData,
                                    name: e.target.value,
                                })
                            }
                            required
                            maxLength={100}
                            placeholder={
                                templateName ?? t('form.namePlaceholder')
                            }
                        />
                        <div>
                            <Label htmlFor="description">
                                {t('form.description')}
                            </Label>
                            <Textarea
                                id="description"
                                value={formData.description}
                                onChange={(e) =>
                                    setFormData({
                                        ...formData,
                                        description: e.target.value,
                                    })
                                }
                                placeholder={t('form.descriptionPlaceholder')}
                                rows={3}
                            />
                        </div>
                    </div>
                </HudSection>
                <TemplatePicker value={selection} onChange={setSelection} />
                {presetSystem && (
                    <LazyPresetPicker
                        system={presetSystem}
                        value={rulesPreset}
                        onChange={setRulesPreset}
                    />
                )}
            </HudForm>
        </HudFormPage>
    );
}

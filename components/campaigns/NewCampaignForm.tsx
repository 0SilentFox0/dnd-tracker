'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import {
    type NewCampaignDetails,
    NewCampaignFields,
} from '@/components/campaigns/NewCampaignFields';
import { TemplatePicker } from '@/components/campaigns/templates/TemplatePicker';
import { HudForm, HudFormPage, HudSection } from '@/components/hud/form';
import { LazyPresetPicker } from '@/components/rules/presets/LazyPresetPicker';
import { Button } from '@/components/ui/button';
import {
    useCreateCampaign,
    useImportCampaign,
    useNewCampaignRules,
    useTemplateSelection,
} from '@/lib/hooks/campaigns';
import { useFormGuard, useNavigateFresh, useNotify } from '@/lib/hooks/common';
import { errorMessage } from '@/lib/utils/common/error-message';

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

    const [formData, setFormData] = useState<NewCampaignDetails>({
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

    const campaignRules = useNewCampaignRules(
        selection,
        templatesLoading,
        templateSystem
    );

    const create = useCreateCampaign();

    const importCampaign = useImportCampaign();

    const loading = create.isPending || importCampaign.isPending;

    useFormGuard(
        !!(
            formData.name ||
            formData.description ||
            selection.file ||
            campaignRules.preset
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
                ...campaignRules.payload,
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
                    <NewCampaignFields
                        value={formData}
                        onChange={setFormData}
                        namePlaceholder={templateName}
                    />
                </HudSection>
                <TemplatePicker value={selection} onChange={setSelection} />
                {campaignRules.presetSystem && (
                    <LazyPresetPicker
                        system={campaignRules.presetSystem}
                        value={campaignRules.preset}
                        onChange={campaignRules.setPreset}
                    />
                )}
            </HudForm>
        </HudFormPage>
    );
}

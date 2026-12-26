'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { CampaignIdentityFields } from './CampaignIdentityFields';
import { CampaignRuleFields } from './CampaignRuleFields';

import { CreditsText } from '@/components/campaigns/templates/CreditsText';
import { SaveAsTemplateDialog } from '@/components/campaigns/templates/SaveAsTemplateDialog';
import { SourceSyncDialog } from '@/components/campaigns/templates/SourceSyncDialog';
import { FormAlert } from '@/components/common/states';
import { HudSection } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { Disclosure } from '@/components/ui/disclosure';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { syncTitleKey } from '@/lib/constants/content/source-sync';
import {
    useCampaignExportUrl,
    useCampaignSettingsForm,
} from '@/lib/hooks/campaigns';
import type {
    CampaignSettings,
    CampaignSettingsMeta,
} from '@/types/campaign/campaigns';

interface CampaignSettingsDialogProps {
    campaignId: string;
    campaign: CampaignSettings;
    meta: CampaignSettingsMeta;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function CampaignSettingsDialog({
    campaignId,
    campaign,
    meta,
    open,
    onOpenChange,
}: CampaignSettingsDialogProps) {
    const t = useTranslations('campaigns');

    const tc = useTranslations('common');

    const form = useCampaignSettingsForm(campaignId, campaign, () =>
        onOpenChange(false)
    );

    const [templateOpen, setTemplateOpen] = useState(false);

    const [syncOpen, setSyncOpen] = useState(false);

    const exportUrl = useCampaignExportUrl(campaignId);

    return (
        <>
            <ResponsiveDialog
                open={open}
                onOpenChange={onOpenChange}
                title={t('settings.title')}
                description={t('settings.description')}
                size="lg"
                hud
                footer={
                    <>
                        <Button
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={form.pending}
                        >
                            {tc('actions.cancel')}
                        </Button>
                        <Button
                            onClick={form.save}
                            disabled={form.pending || !form.fields.name.trim()}
                        >
                            {form.pending
                                ? tc('actions.saving')
                                : tc('actions.save')}
                        </Button>
                    </>
                }
            >
                <CampaignIdentityFields form={form} />
                <CampaignRuleFields form={form} />
                <HudSection title={t('settings.templates')} panel>
                    <div className="flex flex-wrap gap-2">
                        <Button
                            variant="outline"
                            onClick={() => {
                                onOpenChange(false);
                                setTemplateOpen(true);
                            }}
                            disabled={form.pending}
                        >
                            {t('settings.saveAsTemplate')}
                        </Button>
                        {meta.createdFromId && (
                            <Button
                                variant="outline"
                                onClick={() => {
                                    onOpenChange(false);
                                    setSyncOpen(true);
                                }}
                                disabled={form.pending}
                            >
                                {t(
                                    `sourceSync.title.${syncTitleKey(meta.isTemplate)}`
                                )}
                            </Button>
                        )}
                        <Button variant="outline" asChild>
                            <a href={exportUrl} download>
                                {t('settings.export')}
                            </a>
                        </Button>
                    </div>
                </HudSection>
                {meta.credits && (
                    <HudSection
                        header={
                            <Disclosure
                                summary={
                                    <span className="hud-sc text-2xl text-hud-ink">
                                        {t('settings.credits')}
                                    </span>
                                }
                                contentClassName="pt-2"
                            >
                                <div className="ds-panel p-4">
                                    <CreditsText credits={meta.credits} />
                                </div>
                            </Disclosure>
                        }
                    >
                        {null}
                    </HudSection>
                )}
                {meta.canDelete && (
                    <HudSection title={t('settings.danger')} panel>
                        <Button
                            variant="destructive"
                            onClick={form.remove}
                            disabled={form.pending}
                        >
                            {form.removing
                                ? t('settings.deleting')
                                : t('settings.delete')}
                        </Button>
                    </HudSection>
                )}
                {form.error && (
                    <FormAlert className="mt-4">{form.error}</FormAlert>
                )}
            </ResponsiveDialog>
            <SaveAsTemplateDialog
                campaignId={campaignId}
                defaultName={t('settings.defaultTemplateName', {
                    name: campaign.name,
                })}
                open={templateOpen}
                onOpenChange={setTemplateOpen}
            />
            <SourceSyncDialog
                campaignId={campaignId}
                isTemplate={meta.isTemplate}
                open={syncOpen}
                onOpenChange={setSyncOpen}
            />
        </>
    );
}

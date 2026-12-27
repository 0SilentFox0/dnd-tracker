'use client';

import { useTranslations } from 'next-intl';
import { FileUp, Library, Plus, X } from 'lucide-react';

import { PlanList } from './PlanList';

import { FormAlert, LoadingState } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { FileButton } from '@/components/ui/file-button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { useOwnDmCampaigns, useRulesImport } from '@/lib/hooks/rules-share';

function CampaignPicker({
    campaignId,
    onPick,
}: {
    campaignId: string;
    onPick: (id: string) => void;
}) {
    const t = useTranslations('rulesShare.import');

    const { campaigns, isLoading, error } = useOwnDmCampaigns(campaignId);

    if (error) return <FormAlert>{error}</FormAlert>;

    if (isLoading) return <LoadingState />;

    if (campaigns.length === 0)
        return <p className="text-sm text-hud-muted">{t('noCampaigns')}</p>;

    return (
        <fieldset className="space-y-1">
            <legend className="text-sm text-hud-muted">
                {t('pickCampaign')}
            </legend>
            {campaigns.map((campaign) => (
                <Button
                    key={campaign.id}
                    type="button"
                    variant="outline"
                    className="w-full justify-start"
                    onClick={() => onPick(campaign.id)}
                >
                    <Library aria-hidden />
                    <span className="truncate">{campaign.name}</span>
                </Button>
            ))}
        </fieldset>
    );
}

export function ImportDialog({
    campaignId,
    from,
    onClose,
}: {
    campaignId: string;
    from: 'file' | 'campaign';
    onClose: () => void;
}) {
    const t = useTranslations('rulesShare');

    const { source, plan, apply } = useRulesImport(campaignId);

    return (
        <ResponsiveDialog
            hud
            size="lg"
            open
            onOpenChange={(open) => !open && onClose()}
            title={t('import.title')}
            description={t('import.description')}
            footer={
                <>
                    <Button type="button" variant="outline" onClick={onClose}>
                        <X aria-hidden />
                        {t('import.cancel')}
                    </Button>
                    <Button
                        type="button"
                        disabled={!apply.canRun}
                        onClick={async () => {
                            if (await apply.run()) onClose();
                        }}
                    >
                        <Plus aria-hidden />
                        {t('import.add')}
                    </Button>
                </>
            }
        >
            <div className="space-y-3">
                {from === 'file' ? (
                    <FileButton
                        variant="outline"
                        accept=".json,application/json"
                        inputLabel={t('import.pickFile')}
                        onFile={source.file}
                    >
                        <FileUp aria-hidden />
                        {t('import.pickFile')}
                    </FileButton>
                ) : (
                    !plan && (
                        <CampaignPicker
                            campaignId={campaignId}
                            onPick={source.campaign}
                        />
                    )
                )}
                {source.error && <FormAlert>{source.error}</FormAlert>}
                {apply.isStale && <FormAlert>{t('import.changed')}</FormAlert>}
                {apply.error && <FormAlert>{apply.error}</FormAlert>}
                {source.skipped.map((name) => (
                    <p key={name} className="text-sm text-hud-muted">
                        {t('export.skipped', { name })}
                    </p>
                ))}
                {plan && <PlanList plan={plan} />}
            </div>
        </ResponsiveDialog>
    );
}

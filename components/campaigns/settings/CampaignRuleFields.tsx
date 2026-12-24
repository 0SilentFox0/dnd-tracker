import { useTranslations } from 'next-intl';

import { HudSection } from '@/components/hud/form';
import { LabeledInput } from '@/components/ui/labeled-input';
import { SwitchField } from '@/components/ui/switch-field';
import { CampaignStatus } from '@/lib/constants/campaigns';
import type { CampaignSettingsForm } from '@/lib/hooks/campaigns';

export function CampaignRuleFields({
    form: { fields, set, pending },
}: {
    form: CampaignSettingsForm;
}) {
    const t = useTranslations('campaigns');

    return (
        <HudSection title={t('settings.rules')} panel>
            <div className="space-y-4">
                <LabeledInput
                    id="campaign-max-level"
                    label={t('settings.maxLevel')}
                    className="max-w-28"
                    type="number"
                    min="1"
                    max="30"
                    value={fields.maxLevel}
                    onChange={(e) =>
                        set('maxLevel', parseInt(e.target.value) || 1)
                    }
                    disabled={pending}
                />
                <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                    <SwitchField
                        id="allow-player-edit"
                        label={t('settings.allowPlayerEdit')}
                        checked={fields.allowPlayerEdit}
                        onCheckedChange={(v) => set('allowPlayerEdit', v)}
                        disabled={pending}
                    />
                    <SwitchField
                        id="crit-choice-by-dm"
                        label={t('settings.critChoiceByDm')}
                        description={t('settings.critChoiceHint')}
                        checked={fields.critChoiceByDm}
                        onCheckedChange={(v) => set('critChoiceByDm', v)}
                        disabled={pending}
                    />
                    <SwitchField
                        id="acquaintances-enabled"
                        label={t('settings.acquaintances')}
                        checked={fields.acquaintancesEnabled}
                        onCheckedChange={(v) => set('acquaintancesEnabled', v)}
                        disabled={pending}
                    />
                    <SwitchField
                        id="map-library-enabled"
                        label={t('settings.mapLibrary')}
                        checked={fields.mapLibraryEnabled}
                        onCheckedChange={(v) => set('mapLibraryEnabled', v)}
                        disabled={pending}
                    />
                    <SwitchField
                        id="campaign-status"
                        label={t('settings.active')}
                        checked={fields.status === CampaignStatus.ACTIVE}
                        onCheckedChange={(v) =>
                            set(
                                'status',
                                v
                                    ? CampaignStatus.ACTIVE
                                    : CampaignStatus.ARCHIVED
                            )
                        }
                        disabled={pending}
                    />
                </div>
            </div>
        </HudSection>
    );
}

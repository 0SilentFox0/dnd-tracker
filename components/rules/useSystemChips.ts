import type { SystemChip } from './RulesChips';

import { useCampaignModules } from '@/lib/hooks/campaigns';
import { ruleSystemLabelKey } from '@/lib/i18n/system-scope';
import { useTranslator } from '@/lib/i18n/use-translator';

export function useSystemChips(campaignId: string, systemKey: string) {
    const tTerms = useTranslator('gameTerms');

    const modules = useCampaignModules(campaignId);

    const chips: SystemChip[] = [
        {
            key: 'system',
            label: tTerms(ruleSystemLabelKey(systemKey)),
            tone: 'accent',
        },
        ...modules.toggles
            .filter((toggle) => toggle.active)
            .map((toggle) => ({
                key: toggle.id,
                label: tTerms(`module.${toggle.id}.name`),
                tone: 'meta' as const,
            })),
    ];

    return { chips, modules };
}

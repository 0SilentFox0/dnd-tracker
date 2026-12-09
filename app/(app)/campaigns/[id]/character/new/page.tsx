import { redirect } from 'next/navigation';

import '@/lib/server/systems/registry';
import { PlayerDraftForm } from '@/components/characters/player-draft/PlayerDraftForm';
import { SystemDraftForm } from '@/components/systems/SystemDraftForm';
import { SystemGate } from '@/components/systems/SystemGate';
import { requireCampaignMember } from '@/lib/server/campaigns/access';
import { findPlayerCharacterId } from '@/lib/server/characters/core/find-player-character';
import { parseRules } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';

export default async function NewPlayerCharacterPage({
    params,
    searchParams,
}: {
    params: Promise<{ id: string }>;
    searchParams: Promise<{ generate?: string }>;
}) {
    const [{ id }, { generate }] = await Promise.all([params, searchParams]);

    const { userId, isDM, campaign } = await requireCampaignMember(id);

    if (isDM) redirect(`/campaigns/${id}/dm/characters/new?type=player`);

    const existing = await findPlayerCharacterId(id, userId);

    if (existing) redirect(`/campaigns/${id}/character`);

    const { system } = parseRules(campaign.rules);

    if (ruleSystemOf({ system }).creation) {
        return <SystemDraftForm system={system} campaignId={id} />;
    }

    return (
        <SystemGate system={system}>
            <PlayerDraftForm
                campaignId={id}
                initial={generate === '1' ? 'generate' : undefined}
            />
        </SystemGate>
    );
}

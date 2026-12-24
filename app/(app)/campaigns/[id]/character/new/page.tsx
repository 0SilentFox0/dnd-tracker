import { redirect } from 'next/navigation';

import '@/lib/server/systems/registry';
import { NoCharacterState } from '@/components/characters/player-draft/NoCharacterState';
import { SystemDraftForm } from '@/components/systems/SystemDraftForm';
import { requireCampaignMember } from '@/lib/server/campaigns/access';
import { findPlayerCharacterId } from '@/lib/server/characters/core/find-player-character';
import { parseRules } from '@/lib/utils/rules/schema';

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

    return (
        <SystemDraftForm
            system={system}
            campaignId={id}
            initial={generate === '1' ? 'generate' : undefined}
            fallback={<NoCharacterState campaignId={id} canCreate={false} />}
        />
    );
}

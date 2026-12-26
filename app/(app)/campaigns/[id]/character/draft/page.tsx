import { redirect } from 'next/navigation';

import '@/lib/server/systems/registry';
import { SystemDraftForm } from '@/components/systems/SystemDraftForm';
import { requireCampaignMember } from '@/lib/server/campaigns/access';
import { findPendingDraft } from '@/lib/server/characters/core/find-player-character';
import { systemServerOf } from '@/lib/server/systems/lookup';
import { draftIdentity } from '@/lib/utils/characters/draft-identity';
import { parseRules } from '@/lib/utils/rules/schema';
import { withStoredColumns } from '@/lib/utils/rules/systems/columns/column-view';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';

export default async function PlayerDraftPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    const { userId, campaign } = await requireCampaignMember(id);

    const stored = await findPendingDraft(id, userId);

    if (!stored) redirect(`/campaigns/${id}/character`);

    const draft = withStoredColumns(stored);

    const rules = parseRules(campaign.rules);

    const initial = await systemServerOf(rules).drafts?.editInitial?.(
        draft,
        rules
    );

    if (!initial && !ruleSystemOf(rules).creation)
        redirect(`/campaigns/${id}/character`);

    return (
        <SystemDraftForm
            system={rules.system}
            campaignId={id}
            characterId={draft.id}
            initialIdentity={draftIdentity(draft)}
            initial={initial}
        />
    );
}

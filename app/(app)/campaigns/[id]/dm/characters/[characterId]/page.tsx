import { CampaignGameShell } from '@/app/(app)/campaigns/[id]/campaign-game-shell';
import { CharacterProfile } from '@/components/character-profile';
import { campaignKeys } from '@/lib/hooks/campaigns';
import { characterKeys } from '@/lib/hooks/characters';
import { PrefetchedQuery } from '@/lib/providers/prefetched-query';
import { requireCampaignDM } from '@/lib/server/campaigns/access';
import { loadRules } from '@/lib/server/campaigns/rules/rules';
import { readCharacterSheet } from '@/lib/server/characters/core/read/sheet';
import { readOkJson } from '@/lib/utils/api/read-json';
import type { CharacterSheet } from '@/types/characters/sheet';

export default async function DmCharacterPage({
    params,
    searchParams,
}: {
    params: Promise<{ id: string; characterId: string }>;
    searchParams: Promise<{ tab?: string }>;
}) {
    const [{ id, characterId }, { tab }] = await Promise.all([
        params,
        searchParams,
    ]);

    const { campaign, userId } = await requireCampaignDM(id);

    const rules = await loadRules(id);

    const sheet = await readOkJson<CharacterSheet>(
        await readCharacterSheet({
            id,
            characterId,
        })
    );

    const profile = (
        <PrefetchedQuery
            queryKey={characterKeys.sheet(id, characterId)}
            data={sheet}
        >
            <PrefetchedQuery queryKey={campaignKeys.rules(id)} data={rules}>
                <CharacterProfile
                    campaignId={id}
                    characterId={characterId}
                    canEdit
                    initialTab={tab}
                />
            </PrefetchedQuery>
        </PrefetchedQuery>
    );

    return (
        <CampaignGameShell
            campaign={campaign}
            viewer={{ isDM: true, userId }}
            active="character"
        >
            {profile}
        </CampaignGameShell>
    );
}

import type { ReactNode } from 'react';

import { CampaignGameShell } from '@/app/(app)/campaigns/[id]/campaign-game-shell';
import { CharacterProfile } from '@/components/character-profile';
import { NoCharacterState } from '@/components/characters/player-draft/NoCharacterState';
import { campaignKeys } from '@/lib/hooks/campaigns';
import { characterKeys } from '@/lib/hooks/characters';
import { PrefetchedQuery } from '@/lib/providers/prefetched-query';
import { requireCampaignMember } from '@/lib/server/campaigns/access';
import { findPlayerCharacterId } from '@/lib/server/characters/core/find-player-character';
import { readCharacterSheet } from '@/lib/server/characters/core/read/sheet';
import { systemServerOf } from '@/lib/server/systems/registry';
import { readOkJson } from '@/lib/utils/api/read-json';
import { stripPlayerHiddenRules } from '@/lib/utils/rules/player-hidden';
import { parseRules } from '@/lib/utils/rules/schema';
import type { CharacterSheet } from '@/types/characters/sheet';

export default async function CharacterPage({
    params,
    searchParams,
}: {
    params: Promise<{ id: string }>;
    searchParams: Promise<{ tab?: string }>;
}) {
    const [{ id }, { tab }] = await Promise.all([params, searchParams]);

    const access = await requireCampaignMember(id);

    const { userId, isDM, campaign } = access;

    const shell = (content: ReactNode) => (
        <CampaignGameShell
            campaign={campaign}
            viewer={access}
            active="character"
        >
            {content}
        </CampaignGameShell>
    );

    const character = await findPlayerCharacterId(id, userId);

    const rules = parseRules(campaign.rules);

    if (!character) {
        return shell(
            <NoCharacterState
                campaignId={id}
                canCreate={!isDM}
                canGenerate={!!systemServerOf(rules).drafts?.generates}
            />
        );
    }

    const sheet = await readOkJson<CharacterSheet>(
        await readCharacterSheet({
            id,
            characterId: character.id,
            known: {
                userId,
                isDM,
                maxLevel: campaign.maxLevel,
                rules,
                allowPlayerEdit: campaign.allowPlayerEdit,
            },
        })
    );

    const profile = (
        <PrefetchedQuery
            queryKey={characterKeys.sheet(id, character.id)}
            data={sheet}
        >
            <PrefetchedQuery
                queryKey={campaignKeys.rules(id)}
                data={isDM ? rules : stripPlayerHiddenRules(rules)}
            >
                <CharacterProfile
                    campaignId={id}
                    characterId={character.id}
                    canEdit={isDM}
                    initialTab={tab}
                />
            </PrefetchedQuery>
        </PrefetchedQuery>
    );

    return shell(profile);
}

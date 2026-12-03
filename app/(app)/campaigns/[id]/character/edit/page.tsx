import { redirect } from 'next/navigation';

import { requireCampaignMember } from '@/lib/server/campaigns/access';
import { findPlayerCharacterId } from '@/lib/server/characters/core/find-player-character';

export default async function PlayerCharacterEditPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    const { userId, isDM } = await requireCampaignMember(id);

    const character = isDM ? await findPlayerCharacterId(id, userId) : null;

    redirect(
        character
            ? `/campaigns/${id}/dm/characters/${character.id}`
            : `/campaigns/${id}/character`
    );
}

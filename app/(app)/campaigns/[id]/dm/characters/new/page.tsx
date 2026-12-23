import '@/lib/server/systems/registry';
import { CharacterQuizForm } from '@/components/characters/quiz/CharacterQuizForm';
import { SystemDraftForm } from '@/components/systems/SystemDraftForm';
import {
    CharacterType,
    type CharacterTypeValue,
} from '@/lib/constants/characters';
import { requireCampaignDM } from '@/lib/server/campaigns/access';
import { parseRules } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';

export default async function NewCharacterPage({
    params,
    searchParams,
}: {
    params: Promise<{ id: string }>;
    searchParams: Promise<{ type?: string }>;
}) {
    const { id } = await params;

    const { type } = await searchParams;

    const { campaign } = await requireCampaignDM(id);

    const characterType: CharacterTypeValue =
        type === CharacterType.NPC_HERO
            ? CharacterType.NPC_HERO
            : CharacterType.PLAYER;

    const { system } = parseRules(campaign.rules);

    if (ruleSystemOf({ system }).creation) {
        return (
            <SystemDraftForm
                system={system}
                campaignId={id}
                dm={{ characterType }}
            />
        );
    }

    return (
        <CharacterQuizForm
            campaignId={id}
            characterType={characterType}
            systemKey={system.key}
        />
    );
}

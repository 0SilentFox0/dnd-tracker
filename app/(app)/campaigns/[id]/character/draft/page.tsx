import { redirect } from 'next/navigation';

import '@/lib/server/systems/registry';
import { PlayerQuizForm } from '@/components/characters/player-draft/PlayerQuizForm';
import { SystemDraftForm } from '@/components/systems/SystemDraftForm';
import { SystemGate } from '@/components/systems/SystemGate';
import type { GoalKind } from '@/lib/constants/characters';
import { HERO_ARCHETYPE_KEYS } from '@/lib/constants/hero-archetypes';
import { requireCampaignMember } from '@/lib/server/campaigns/access';
import { findPendingDraft } from '@/lib/server/characters/core/find-player-character';
import { systemServerOf } from '@/lib/server/systems/lookup';
import { validateAbilityScores } from '@/lib/utils/characters/generate';
import { parseRules } from '@/lib/utils/rules/schema';
import { withStoredColumns } from '@/lib/utils/rules/systems/column-view';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';
import type { DraftInput } from '@/types/characters';

export default async function PlayerDraftPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    const { userId, campaign } = await requireCampaignMember(id);

    const stored = await findPendingDraft(id, userId);

    if (!stored) redirect(`/campaigns/${id}/character`);

    const c = withStoredColumns(stored);

    const rules = parseRules(campaign.rules);

    if (ruleSystemOf(rules).creation) {
        const initialIdentity = {
            name: c.name,
            alignment: c.alignment ?? undefined,
            background: c.background ?? undefined,
            avatar: c.avatar ?? undefined,
            goals: (
                (c.goals as Array<{ text: string; kind: GoalKind }> | null) ??
                []
            ).map(({ text, kind }) => ({ text, kind })),
        };

        return (
            <SystemDraftForm
                system={rules.system}
                campaignId={id}
                characterId={c.id}
                initialIdentity={initialIdentity}
            />
        );
    }

    const edit = await systemServerOf(rules).drafts?.editInitial?.(c, rules);

    if (!edit) redirect(`/campaigns/${id}/character`);

    const { choices, classSkills, scores } = edit;

    const archetype =
        HERO_ARCHETYPE_KEYS.find((k) => k === c.archetype) ?? 'warrior';

    const initial: DraftInput = {
        name: c.name,
        race: c.race,
        class: c.class,
        classId:
            (Array.isArray(c.classes)
                ? (c.classes as Array<{ classId?: string }>)[0]?.classId
                : undefined) ?? undefined,
        archetype,
        alignment: c.alignment ?? undefined,
        background: c.background ?? undefined,
        avatar: c.avatar ?? undefined,
        method: validateAbilityScores(scores, 'standard')
            ? 'standard'
            : validateAbilityScores(scores, 'pointBuy')
              ? 'pointBuy'
              : 'rolled',
        ...scores,
        ...(choices && { choices }),
        classSkills,
        primaryAbility:
            (c.primaryAbility as DraftInput['primaryAbility']) ?? undefined,
        goals: (
            (c.goals as Array<{
                text: string;
                kind: NonNullable<DraftInput['goals']>[number]['kind'];
            }> | null) ?? []
        ).map(({ text, kind }) => ({ text, kind })),
    };

    return (
        <SystemGate system={rules.system}>
            <PlayerQuizForm
                campaignId={id}
                characterId={c.id}
                initial={initial}
            />
        </SystemGate>
    );
}

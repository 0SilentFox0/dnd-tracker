import { campaignPatch, campaignPost } from '@/lib/api/systems-kit';
import type { CharacterTypeValue, GoalKind } from '@/lib/constants/characters';
import type { CanonPicks } from '@/systems/wfrpcreation/rules';
import type { Character } from '@/types/characters';

export interface WfrpDraftIdentityInput {
    name: string;
    alignment?: string;
    background?: string;
    avatar?: string;
    goals?: Array<{ text: string; kind: GoalKind }>;
}

export interface WfrpDraftInput extends WfrpDraftIdentityInput {
    speciesId: string;
    career: { mode: 'rolled' | 'choice' | 'free'; careerId: string };
    stats:
        | { mode: 'rolled'; rolls: number[] }
        | { mode: 'rearranged'; rolls: number[]; arranged: number[] }
        | { mode: 'free'; points: number[] };
    talents: string[];
    canon?: CanonPicks;
    owner?: { type: CharacterTypeValue; controlledBy: string };
}

export const createWfrpDraft = (campaignId: string, body: WfrpDraftInput) =>
    campaignPost<Character>(campaignId, '/characters/draft', body);

export const updateWfrpDraftIdentity = (
    campaignId: string,
    characterId: string,
    body: WfrpDraftIdentityInput
) =>
    campaignPatch<Character>(
        campaignId,
        `/characters/${characterId}/draft`,
        body
    );

import {
    campaignDelete,
    campaignGet,
    campaignPatch,
    campaignPost,
    campaignPut,
} from '@/lib/api/client';
import { systemPath } from '@/lib/api/system';
import {
    type CharacterTypeValue,
    type GoalKind,
} from '@/lib/constants/characters';
import type { GoalInput } from '@/lib/schemas/character-goals';
import type { CreateTokenInput } from '@/lib/schemas/character-tokens';
import type { UtilityCastInput } from '@/lib/schemas/out-of-combat';
import { formDataToCharacter } from '@/lib/utils/characters/character-form';
import type {
    AwardXpBody,
    CharacterFlatPatch,
    CharacterLogEntry,
    ResourcesEditBody,
    RestBody,
} from '@/types/character-operations';
import type { RosterHero } from '@/types/character-roster';
import type { CharacterSheet } from '@/types/character-sheet';
import type {
    CharacterGoal,
    CharacterResources,
} from '@/types/character-state';
import type { CharacterToken } from '@/types/character-tokens';
import type {
    Character,
    CharacterFormData,
    CharacterListItem,
    DraftInput,
} from '@/types/characters';
import type { ChoicesBody, StartingKitResult } from '@/types/choices';
import type { ClassLevelUpPick } from '@/types/classes';
import type {
    HitDieResult,
    SheetRollBody,
    SheetRollResult,
} from '@/types/sheet-rolls';
import type { TravelDestinations } from '@/types/world';

export async function getCharacter(
    campaignId: string,
    characterId: string
): Promise<Character> {
    return campaignGet<Character>(campaignId, `/characters/${characterId}`);
}

export const putCharacterGoals = (
    campaignId: string,
    characterId: string,
    goals: GoalInput[],
    seen?: string[]
) =>
    campaignPut<{ goals: CharacterGoal[] }>(
        campaignId,
        `/characters/${characterId}/goals`,
        { goals, seen }
    );

export const putCharacterNotes = (
    campaignId: string,
    characterId: string,
    notes: string
) =>
    campaignPut<{ notes: string | null }>(
        campaignId,
        `/characters/${characterId}/notes`,
        { notes }
    );

export const createCharacterToken = (
    campaignId: string,
    characterId: string,
    body: CreateTokenInput
) =>
    campaignPost<{ token: CharacterToken }>(
        campaignId,
        `/characters/${characterId}/tokens`,
        body
    );

export const deleteCharacterToken = (
    campaignId: string,
    characterId: string,
    tokenId: string
) =>
    campaignDelete<{ ok: true }>(
        campaignId,
        `/characters/${characterId}/tokens/${tokenId}`
    );

export const removeSheetEffect = (
    campaignId: string,
    characterId: string,
    entryId: string
) =>
    campaignDelete<{ ok: true }>(
        campaignId,
        `/characters/${characterId}/sheet-effects/${entryId}`
    );

export const getCharacterSheet = (campaignId: string, characterId: string) =>
    campaignGet<CharacterSheet>(campaignId, `/characters/${characterId}/sheet`);

export const getCharacterSheetSummary = (
    campaignId: string,
    characterId: string
) =>
    campaignGet<CharacterSheet>(
        campaignId,
        `/characters/${characterId}/sheet?view=summary`
    );

export async function getCharacters(
    campaignId: string,
    opts?: {
        type?: CharacterTypeValue;
        status?: 'pending';
        compact?: boolean;
        maxHp?: boolean;
    }
): Promise<CharacterListItem[]> {
    const params = new URLSearchParams();

    if (opts?.type) params.set('type', opts.type);

    if (opts?.status) params.set('status', opts.status);

    if (opts?.compact) params.set('compact', '1');

    if (opts?.maxHp) params.set('maxHp', '1');

    const qs = params.toString();

    const path = qs ? `/characters?${qs}` : '/characters';

    return campaignGet<Character[]>(campaignId, path);
}

export async function createCharacter(
    campaignId: string,
    data: CharacterFormData
): Promise<Character & StartingKitResult> {
    const flatData = formDataToCharacter(data);

    return campaignPost<Character & StartingKitResult>(
        campaignId,
        '/characters',
        flatData
    );
}

export async function updateCharacter(
    campaignId: string,
    characterId: string,
    data: Partial<CharacterFormData> | CharacterFlatPatch
): Promise<Character> {
    const flatData =
        'basicInfo' in data && data.basicInfo
            ? formDataToCharacter(data as CharacterFormData)
            : data;

    return campaignPatch<Character>(
        campaignId,
        `/characters/${characterId}`,
        flatData
    );
}

export async function levelUpCharacter(
    campaignId: string,
    characterId: string,
    pick: ClassLevelUpPick = {}
): Promise<Character & { levelUpDetails?: unknown }> {
    return campaignPost<Character & { levelUpDetails?: unknown }>(
        campaignId,
        systemPath.character(characterId, 'level-up'),
        pick
    );
}

export async function deleteCharacter(
    campaignId: string,
    characterId: string
): Promise<void> {
    await campaignDelete<void>(campaignId, `/characters/${characterId}`);
}

export async function deleteAllCharacters(
    campaignId: string
): Promise<{ success: boolean; deleted: number }> {
    return campaignDelete<{ success: boolean; deleted: number }>(
        campaignId,
        '/characters'
    );
}

export const getCharacterRoster = (campaignId: string) =>
    campaignGet<RosterHero[]>(campaignId, '/characters/roster');

export const createDraft = (campaignId: string, body: DraftInput) =>
    campaignPost<Character>(campaignId, '/characters/draft', body);

export const updateDraft = (
    campaignId: string,
    characterId: string,
    body: DraftInput
) =>
    campaignPatch<Character>(
        campaignId,
        `/characters/${characterId}/draft`,
        body
    );

export const withdrawDraft = (campaignId: string, characterId: string) =>
    campaignDelete<{ success: boolean }>(
        campaignId,
        `/characters/${characterId}/draft`
    );

export const getBackstoryAvailability = (campaignId: string) =>
    campaignGet<{ available: boolean; image: boolean }>(
        campaignId,
        '/characters/draft/backstory'
    );

export const getDraftPortraitPools = (campaignId: string) =>
    campaignGet<{ pools: Record<string, string[]> }>(
        campaignId,
        '/characters/draft/portraits'
    );

export const generateDraftAvatar = (
    campaignId: string,
    body: { name: string; race: string; archetype: string; class: string }
) =>
    campaignPost<{ url: string }>(campaignId, '/characters/draft/avatar', body);

export const generateBackstory = (
    campaignId: string,
    body: {
        name: string;
        race: string;
        archetype: string;
        class: string;
        background?: string;
    }
) =>
    campaignPost<{
        background: string;
        goals: Array<{ text: string; kind: GoalKind }>;
    }>(campaignId, '/characters/draft/backstory', body);

export type ReviewBody =
    | { action: 'approve' }
    | { action: 'return'; note: string };

export const reviewCharacter = (
    campaignId: string,
    characterId: string,
    body: ReviewBody
) =>
    campaignPost<{
        id: string;
        status: string;
        reviewNote: string | null;
        kitSkipped?: string[];
    }>(campaignId, `/characters/${characterId}/review`, body);

export const postRest = (campaignId: string, body: RestBody) =>
    campaignPost<{
        characters: { id: string; resources: CharacterResources }[];
        gameMinutes: number;
    }>(campaignId, '/rest', body);

export const postArcaneRecovery = (
    campaignId: string,
    characterId: string,
    picks: Record<string, number>
) =>
    campaignPost<{ resources: CharacterResources }>(
        campaignId,
        systemPath.character(characterId, 'arcane-recovery'),
        { picks }
    );

export const postHitDie = (
    campaignId: string,
    characterId: string,
    classId: string
) =>
    campaignPost<HitDieResult>(
        campaignId,
        systemPath.character(characterId, 'hit-dice'),
        { classId }
    );

export const postSheetRoll = (
    campaignId: string,
    characterId: string,
    body: SheetRollBody
) =>
    campaignPost<SheetRollResult>(
        campaignId,
        `/characters/${characterId}/roll`,
        body
    );

export const postExperience = (campaignId: string, body: AwardXpBody) =>
    campaignPost<{ characters: { id: string; experience: number }[] }>(
        campaignId,
        '/experience',
        body
    );

export const castUtilitySpell = (
    campaignId: string,
    characterId: string,
    body: UtilityCastInput
) =>
    campaignPost<{
        resources: CharacterResources;
        log: {
            name: string;
            test?: { success: boolean };
            travel?: { markerName: string };
        };
    }>(campaignId, `/characters/${characterId}/cast`, body);

export const getTravelDestinations = (
    campaignId: string,
    characterId: string
) =>
    campaignGet<TravelDestinations>(
        campaignId,
        `/characters/${characterId}/travel-destinations`
    );

export const patchResources = (
    campaignId: string,
    characterId: string,
    body: ResourcesEditBody
) =>
    campaignPatch<{ resources: CharacterResources }>(
        campaignId,
        `/characters/${characterId}/resources`,
        body
    );

export const getCharacterLog = (
    campaignId: string,
    characterId: string,
    cursor?: string
) =>
    campaignGet<{ entries: CharacterLogEntry[]; nextCursor: string | null }>(
        campaignId,
        `/characters/${characterId}/log${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`
    );

export const putCharacterChoices = (
    campaignId: string,
    characterId: string,
    body: ChoicesBody
) =>
    campaignPut<Character>(
        campaignId,
        systemPath.character(characterId, 'choices'),
        body
    );

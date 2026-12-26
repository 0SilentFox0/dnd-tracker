import { useQuery, useQueryClient } from '@tanstack/react-query';

import { characterKeys, characterWriteKeys } from './keys';

import {
    createCharacter,
    deleteAllCharacters,
    deleteCharacter,
    getCharacter,
    getCharacters,
    levelUpCharacter,
    updateCharacter,
} from '@/lib/api/characters';
import { type CharacterTypeValue } from '@/lib/constants/characters';
import { invalidateCampaignRules } from '@/lib/hooks/campaigns/invalidate';
import { useCrudMutation } from '@/lib/hooks/common';
import { moduleQueryKeys } from '@/lib/hooks/systems/module-queries';
import { ENTITY_STALE_MS } from '@/lib/providers/query-provider';
import type {
    Character,
    CharacterFormData,
    CharacterListItem,
} from '@/types/characters';
import type { CharacterFlatPatch } from '@/types/characters/operations';

export type { Character };

// compact: no heavy JSON/inventory (less egress)
export function useCharacters(
    campaignId: string,
    opts?: {
        type?: CharacterTypeValue;
        status?: 'pending';
        compact?: boolean;
        maxHp?: boolean;
        enabled?: boolean;
    }
) {
    return useQuery<CharacterListItem[]>({
        queryKey: characterKeys.list(
            campaignId,
            `${opts?.status ?? opts?.type ?? 'all'}${opts?.maxHp ? ':maxHp' : ''}`,
            !!opts?.compact
        ),
        queryFn: () => getCharacters(campaignId, opts),
        staleTime: ENTITY_STALE_MS,
        enabled: !!campaignId && (opts?.enabled ?? true),
    });
}

export function useCharacter(campaignId: string, characterId: string) {
    return useQuery<Character>({
        queryKey: characterKeys.detail(campaignId, characterId),
        queryFn: () => getCharacter(campaignId, characterId),
        // Editors seed a form from this; other writers (profile, battles) don't invalidate it.
        staleTime: 0,
        enabled: !!campaignId && !!characterId,
    });
}

export function useCreateCharacter(campaignId: string) {
    const queryClient = useQueryClient();

    return useCrudMutation({
        mutationFn: (data: CharacterFormData) =>
            createCharacter(campaignId, data),
        invalidateKeys: characterWriteKeys(campaignId),
        onSuccess: () => invalidateCampaignRules(queryClient, campaignId),
    });
}

export function useUpdateCharacter(
    campaignId: string,
    characterId: string,
    opts?: { awaitInvalidation?: boolean }
) {
    return useCrudMutation({
        awaitInvalidation: opts?.awaitInvalidation,
        mutationFn: (data: CharacterFormData | CharacterFlatPatch) =>
            updateCharacter(campaignId, characterId, data),
        invalidateKeys: [
            ...characterWriteKeys(campaignId),
            characterKeys.detail(campaignId, characterId),
            ...moduleQueryKeys('characters', campaignId, characterId),
            characterKeys.sheet(campaignId, characterId),
        ],
    });
}

export const levelUpInvalidateKeys = (campaignId: string) => [
    ...characterWriteKeys(campaignId),
    characterKeys.details(campaignId),
    characterKeys.sheet(campaignId),
    ...moduleQueryKeys('characters', campaignId),
];

export function useLevelUpCharacter(campaignId: string) {
    return useCrudMutation({
        mutationFn: (characterId: string) =>
            levelUpCharacter(campaignId, characterId),
        invalidateKeys: levelUpInvalidateKeys(campaignId),
    });
}

export function useDeleteCharacter(campaignId: string) {
    return useCrudMutation({
        mutationFn: (characterId: string) =>
            deleteCharacter(campaignId, characterId),
        invalidateKeys: characterWriteKeys(campaignId),
    });
}

export function useDeleteAllCharacters(campaignId: string) {
    return useCrudMutation({
        mutationFn: () => deleteAllCharacters(campaignId),
        invalidateKeys: characterWriteKeys(campaignId),
    });
}

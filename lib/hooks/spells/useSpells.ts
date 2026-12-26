import { useQuery } from '@tanstack/react-query';

import { usePutSpell } from './cache';
import { spellKeys, spellWriteScope } from './keys';

import {
    createSpell,
    createSpellGroup,
    deleteAllSpells,
    deleteSpell,
    deleteSpellsByLevel,
    getSpell,
    getSpellGroups,
    getSpellRows,
    getSpells,
    moveSpellToGroup,
    removeAllSpellsFromGroup,
    removeSpellFromGroup,
    renameSpellGroup,
    updateSpell,
    updateSpellGroup,
} from '@/lib/api/spells';
import { useCrudMutation } from '@/lib/hooks/common';
import { REFERENCE_STALE_MS } from '@/lib/providers/query-provider';
import type {
    CreateSpellInput,
    DeleteSpellsByLevelInput,
    UpdateSpellInput,
} from '@/lib/schemas/content/spells';
import type { SpellListRow } from '@/lib/utils/spells/list-row';
import type { Spell, SpellGroup } from '@/types/content/spells';

export type { Spell, SpellGroup };

export function useSpells(campaignId: string, opts?: { enabled?: boolean }) {
    return useQuery<Spell[]>({
        queryKey: spellKeys.list(campaignId),
        queryFn: () => getSpells(campaignId),
        staleTime: REFERENCE_STALE_MS,
        enabled: !!campaignId && (opts?.enabled ?? true),
    });
}

export function useSpellRows(campaignId: string) {
    return useQuery<SpellListRow[]>({
        queryKey: spellKeys.rows(campaignId),
        queryFn: () => getSpellRows(campaignId),
        staleTime: REFERENCE_STALE_MS,
        enabled: !!campaignId,
    });
}

export function useSpellGroups(
    campaignId: string,
    opts?: { enabled?: boolean }
) {
    return useQuery<SpellGroup[]>({
        queryKey: spellKeys.groups(campaignId),
        queryFn: () => getSpellGroups(campaignId),
        staleTime: REFERENCE_STALE_MS,
        enabled: opts?.enabled ?? true,
    });
}

export function useCreateSpellGroup(campaignId: string) {
    return useCrudMutation({
        mutationFn: (name: string) => createSpellGroup(campaignId, { name }),
        invalidateKeys: [spellKeys.groups(campaignId)],
    });
}

export function useRenameSpellGroup(campaignId: string, errorText?: string) {
    return useCrudMutation({
        scope: spellWriteScope(campaignId),
        errorText,
        mutationFn: (data: { groupId: string; name: string }) =>
            renameSpellGroup(campaignId, data.groupId, data.name),
        invalidateKeys: [
            spellKeys.list(campaignId),
            spellKeys.groups(campaignId),
        ],
    });
}

export function useUpdateSpellGroup(campaignId: string) {
    return useCrudMutation({
        scope: spellWriteScope(campaignId),
        mutationFn: (data: {
            groupId: string;
            name?: string;
            color?: string | null;
            icon?: string | null;
        }) => {
            const { groupId, ...patch } = data;

            return updateSpellGroup(campaignId, groupId, patch);
        },
        invalidateKeys: [
            spellKeys.list(campaignId),
            spellKeys.groups(campaignId),
        ],
    });
}

export function useRemoveAllSpellsFromGroup(campaignId: string) {
    return useCrudMutation({
        scope: spellWriteScope(campaignId),
        mutationFn: (groupId: string) =>
            removeAllSpellsFromGroup(campaignId, groupId),
        invalidateKeys: [spellKeys.list(campaignId)],
    });
}

export function useRemoveSpellFromGroup(campaignId: string, errorText?: string) {
    return useCrudMutation({
        scope: spellWriteScope(campaignId),
        errorText,
        mutationFn: (spellId: string) =>
            removeSpellFromGroup(campaignId, spellId),
        onSuccess: usePutSpell(campaignId),
    });
}

export function useMoveSpellToGroup(campaignId: string, errorText?: string) {
    return useCrudMutation({
        scope: spellWriteScope(campaignId),
        errorText,
        mutationFn: (data: { spellId: string; groupId: string | null }) =>
            moveSpellToGroup(campaignId, data.spellId, data.groupId),
        onSuccess: usePutSpell(campaignId),
    });
}

export function useDeleteAllSpells(campaignId: string) {
    return useCrudMutation({
        scope: spellWriteScope(campaignId),
        mutationFn: () => deleteAllSpells(campaignId),
        invalidateKeys: [
            spellKeys.list(campaignId),
            spellKeys.groups(campaignId),
        ],
    });
}

export function useSpell(campaignId: string, spellId: string) {
    return useQuery<Spell>({
        queryKey: spellKeys.detail(campaignId, spellId),
        queryFn: () => getSpell(campaignId, spellId),
    });
}

export function useCreateSpell(campaignId: string) {
    return useCrudMutation({
        scope: spellWriteScope(campaignId),
        mutationFn: (data: CreateSpellInput) => createSpell(campaignId, data),
        onSuccess: usePutSpell(campaignId),
    });
}

export function useUpdateSpell(campaignId: string, spellId: string) {
    return useCrudMutation({
        scope: spellWriteScope(campaignId),
        mutationFn: (data: UpdateSpellInput) =>
            updateSpell(campaignId, spellId, data),
        onSuccess: usePutSpell(campaignId),
    });
}

export function useDeleteSpell(campaignId: string, spellId: string) {
    return useCrudMutation({
        scope: spellWriteScope(campaignId),
        mutationFn: () => deleteSpell(campaignId, spellId),
        invalidateKeys: [spellKeys.list(campaignId)],
    });
}

export function useDeleteSpellsByLevel(campaignId: string) {
    return useCrudMutation({
        scope: spellWriteScope(campaignId),
        mutationFn: (input: DeleteSpellsByLevelInput) =>
            deleteSpellsByLevel(campaignId, input),
        invalidateKeys: [spellKeys.list(campaignId)],
    });
}

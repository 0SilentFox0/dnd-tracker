'use client';

import { useTranslations } from 'next-intl';

import {
    useCharacters,
    useDeleteAllCharacters,
    useDeleteCharacter,
    useLevelUpCharacter,
} from './useCharacters';

import type { CharacterTypeValue } from '@/lib/constants/characters';
import { useConfirm, useLeavingIds, useNotify, useSearch } from '@/lib/hooks/common';
import type { CharacterListItem } from '@/types/characters';

const EMPTY: CharacterListItem[] = [];

const characterFields = (character: CharacterListItem) => [
    character.name,
    character.user?.displayName,
];

export function useDmCharactersPage(
    campaignId: string,
    type?: CharacterTypeValue
) {
    const t = useTranslations('characters.list');

    const confirm = useConfirm();

    const notify = useNotify();

    const tc = useTranslations('common.actions');

    const query = useCharacters(campaignId, { ...(type && { type }), maxHp: true });

    const search = useSearch(query.data ?? EMPTY, characterFields);

    const deleteAll = useDeleteAllCharacters(campaignId);

    const deleteOne = useDeleteCharacter(campaignId);

    const leaving = useLeavingIds();

    const levelUpMutation = useLevelUpCharacter(campaignId);

    const levelUp = (character: CharacterListItem) =>
        levelUpMutation.mutate(character.id, {
            onError: () => void notify(t('levelUpFailed')),
        });

    const confirmDelete = (character: CharacterListItem) =>
        confirm({
            title: t('deleteTitle'),
            description: t('deleteDescription', { name: character.name }),
            confirmLabel: tc('delete'),
            destructive: true,
            onConfirm: async () => {
                leaving.leave(character.id);

                try {
                    await deleteOne.mutateAsync(character.id);
                } catch (error) {
                    leaving.restore(character.id);
                    throw error;
                }
            },
        });

    const removeAll = () => deleteAll.mutateAsync();

    return {
        query,
        search,
        actions: { levelUp, confirmDelete, removeAll },
        status: {
            isDeletingAll: deleteAll.isPending,
            leavingIds: leaving.ids,
            levelingUpId: levelUpMutation.isPending
                ? levelUpMutation.variables
                : undefined,
        },
    };
}

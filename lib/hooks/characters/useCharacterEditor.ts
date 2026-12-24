'use client';

import { useEffect, useState } from 'react';

import { useCharacterForm } from './useCharacterForm';
import { useCharacter, useUpdateCharacter } from './useCharacters';

import { ApiError } from '@/lib/api/client';
import {
    useCampaignMembers,
    useCampaignSystemSelection,
} from '@/lib/hooks/campaigns';
import { useRaces } from '@/lib/hooks/races';
import {
    characterToFormData,
    mergeLevelUpIntoForm,
} from '@/lib/utils/characters/character-form';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { statColumnsOf } from '@/lib/utils/rules/systems/stats';
import type { Character } from '@/types/characters';
import type { GameClassData } from '@/types/classes';
import type { EquippedItems } from '@/types/inventory';

export interface CharacterEditorOptions {
    campaignId: string;
    characterId: string;
    /** Class rows of the campaign; absent when its system has no class mode */
    classesById?: Record<string, GameClassData>;
    onSaved: () => void;
}

export function useCharacterEditor({
    campaignId,
    characterId,
    classesById,
    onSaved,
}: CharacterEditorOptions) {
    const query = useCharacter(campaignId, characterId);

    const update = useUpdateCharacter(campaignId, characterId);

    const { members, isLoading: membersLoading } =
        useCampaignMembers(campaignId);

    const { data: races = [] } = useRaces(campaignId);

    const progressionOf = (race: string) =>
        races.find((r) => r.name === race)?.spellSlotProgression;

    const [equipped, setEquipped] = useState<EquippedItems>({});

    // known from the first render, so the form is never seeded without the slot table
    const selection = useCampaignSystemSelection(campaignId);

    const system = selection && ruleSystemOf({ system: selection });

    const [seededFor, setSeededFor] = useState<string | null>(null);

    const heroForm = system?.heroBuild?.form;

    const toFormData = (character: Partial<Character> & { race: string }) =>
        characterToFormData(character, {
            raceProgression: progressionOf(character.race),
            slots: heroForm?.slots,
        });

    const form = useCharacterForm({
        classesById,
        heroForm,
        requireRace: system?.lineage,
        requireClass: system ? statColumnsOf(system).has('classes') : undefined,
        onSubmit: async (data) => {
            const saved = await update
                .mutateAsync(data)
                .catch(async (e: unknown) => {
                    if (e instanceof ApiError && e.status === 409) {
                        await query.refetch();
                        setSeededFor(null);
                    }

                    throw e;
                });

            onSaved();

            return toFormData(saved);
        },
    });

    const { setFormData } = form.actions;

    const mergeLevelUp = (updated: Character) =>
        setFormData((prev) =>
            mergeLevelUpIntoForm(prev, updated, { slots: heroForm?.slots })
        );

    // Seed once from data fetched on this mount: a cached snapshot may predate saves made elsewhere,
    // and later refetches must not overwrite what the user is typing.
    const freshData = query.isFetchedAfterMount ? query.data : undefined;

    useEffect(() => {
        if (!freshData || seededFor === characterId) return;

        setFormData(toFormData(freshData));
        setEquipped((freshData.inventory?.equipped as EquippedItems) ?? {}); // eslint-disable-line react-hooks/set-state-in-effect -- seed from the first server snapshot
        setSeededFor(characterId);
    }, [freshData, characterId, seededFor, setFormData]); // eslint-disable-line react-hooks/exhaustive-deps -- races and rules only inform the default of an empty slot table

    return {
        query,
        ready: seededFor === characterId,
        form,
        mergeLevelUp,
        equipped,
        setEquipped,
        options: { members, membersLoading, races },
    };
}

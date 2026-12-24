'use client';

import { useEffect, useMemo, useState } from 'react';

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
import { rebaseFormData } from '@/lib/utils/characters/form/rebase';
import { jsonEqual } from '@/lib/utils/common/stable-stringify';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { statColumnsOf } from '@/lib/utils/rules/systems/stats';
import type { Character, CharacterFormData } from '@/types/characters';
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

    const [seed, setSeed] = useState<{
        id: string;
        data: CharacterFormData;
    } | null>(null);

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
                    if (e instanceof ApiError && e.status === 409)
                        await rebaseOnFresh();

                    throw e;
                });

            onSaved();

            const next = toFormData(saved);

            setSeed({ id: characterId, data: next });

            return next;
        },
    });

    const { setFormData } = form.actions;

    const rebaseOnFresh = async () => {
        const { data } = await query.refetch();

        if (!data || !seed) return;

        const fresh = toFormData(data);

        setFormData((prev) => rebaseFormData(seed.data, prev, fresh));
        setSeed({ id: characterId, data: fresh });
    };

    const mergeLevelUp = (updated: Character) => {
        const merge = (prev: CharacterFormData) =>
            mergeLevelUpIntoForm(prev, updated, { slots: heroForm?.slots });

        setFormData(merge);
        setSeed((prev) => prev && { ...prev, data: merge(prev.data) });
    };

    // Seed once from data fetched on this mount: a cached snapshot may predate saves made elsewhere,
    // and later refetches must not overwrite what the user is typing.
    const freshData = query.isFetchedAfterMount ? query.data : undefined;

    useEffect(() => {
        if (!freshData || seed?.id === characterId) return;

        const data = toFormData(freshData);

        setFormData(data);
        setEquipped((freshData.inventory?.equipped as EquippedItems) ?? {}); // eslint-disable-line react-hooks/set-state-in-effect -- seed from the first server snapshot
        setSeed({ id: characterId, data });
    }, [freshData, characterId, seed, setFormData]); // eslint-disable-line react-hooks/exhaustive-deps -- races and rules only inform the default of an empty slot table

    const ready = seed?.id === characterId;

    const dirty = useMemo(
        () => ready && !jsonEqual(seed.data, form.formData),
        [ready, seed, form.formData]
    );

    return {
        query,
        ready,
        dirty,
        form,
        mergeLevelUp,
        equipped,
        setEquipped,
        options: { members, membersLoading, races },
    };
}

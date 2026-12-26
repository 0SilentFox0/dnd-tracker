'use client';

import { useMemo, useState } from 'react';

import { useCharacterForm } from './useCharacterForm';
import { useCharacter, useUpdateCharacter } from './useCharacters';

import { ApiError } from '@/lib/api/client';
import {
    useCampaignMembers,
    useCampaignSystemSelection,
} from '@/lib/hooks/campaigns';
import { useContentSave } from '@/lib/hooks/common';
import { useRaces } from '@/lib/hooks/races';
import {
    changedCharacterFields,
    characterBodyGroups,
    characterToFormData,
    mergeLevelUpIntoForm,
} from '@/lib/utils/characters/character-form';
import { rebaseFormData } from '@/lib/utils/characters/form/rebase';
import { jsonEqual } from '@/lib/utils/common/stable-stringify';
import { editBaseOf } from '@/lib/utils/content/edit-patch';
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

/** `row`: the stored hero `data` was made from, what an edit is compared with */
interface HeroSeed {
    id: string;
    data: CharacterFormData;
    row: object;
}

function heroEdit(seed: HeroSeed, data: CharacterFormData) {
    const body = changedCharacterFields(seed.data, data);

    // the server merges the ledger of paid advances itself
    const { characteristics: _c, systemBaseline: _b, ...compared } = body;

    return { body, _base: editBaseOf(seed.row, compared) };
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

    const [seed, setSeed] = useState<HeroSeed | null>(null);

    const contentSave = useContentSave();

    const heroForm = system?.heroBuild?.form;

    const toFormData = (character: Partial<Character> & { race: string }) =>
        characterToFormData(character, {
            raceProgression: progressionOf(character.race),
            slots: heroForm?.slots,
        });

    const form = useCharacterForm({
        classesById,
        heroForm,
        requireRace: system && !!system.lineage,
        requireClass: system ? statColumnsOf(system).has('classes') : undefined,
        onSubmit: async (data) => {
            const saved = await send(data).catch(async (e: unknown) => {
                if (e instanceof ApiError && e.status === 409)
                    await rebaseOnFresh();

                throw e;
            });

            // the conflict question was closed: the form stays as typed
            if (!saved) return;

            onSaved();

            const next = toFormData(saved);

            setSeed({ id: characterId, data: next, row: saved });

            return next;
        },
    });

    const send = async (data: CharacterFormData) => {
        if (!seed) return update.mutateAsync(data);

        const { body, _base } = heroEdit(seed, data);

        const result = await contentSave(
            { ...body, _base },
            (patch) => update.mutateAsync(patch),
            characterBodyGroups(data)
        );

        return result?.saved;
    };

    const { setFormData } = form.actions;

    const rebaseOnFresh = async () => {
        const { data } = await query.refetch();

        if (!data || !seed) return;

        const fresh = toFormData(data);

        setFormData((prev) => rebaseFormData(seed.data, prev, fresh));
        setSeed({ id: characterId, data: fresh, row: data });
    };

    const mergeLevelUp = (updated: Character) => {
        const merge = (prev: CharacterFormData) =>
            mergeLevelUpIntoForm(prev, updated, { slots: heroForm?.slots });

        setFormData(merge);
        setSeed(
            (prev) =>
                prev && {
                    ...prev,
                    data: merge(prev.data),
                    row: { ...prev.row, ...updated },
                }
        );
    };

    // Seed once from data fetched on this mount: a cached snapshot may predate saves made elsewhere,
    // and later refetches must not overwrite what the user is typing.
    const freshData = query.isFetchedAfterMount ? query.data : undefined;

    if (freshData && seed?.id !== characterId) {
        const data = toFormData(freshData);

        setFormData(data);
        setEquipped((freshData.inventory?.equipped as EquippedItems) ?? {});
        setSeed({ id: characterId, data, row: freshData });
    }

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

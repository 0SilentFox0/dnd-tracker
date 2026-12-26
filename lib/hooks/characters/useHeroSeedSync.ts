'use client';

import type { useCharacter } from './useCharacters';

import {
    type characterToFormData,
    mergeLevelUpIntoForm,
} from '@/lib/utils/characters/character-form';
import { rebaseFormData } from '@/lib/utils/characters/form/rebase';
import type { Character, CharacterFormData } from '@/types/characters';
import type { EquippedItems } from '@/types/inventory';

/** `row`: the stored hero `data` was made from, what an edit is compared with */
export interface HeroSeed {
    id: string;
    data: CharacterFormData;
    row: object;
}

type Slots = NonNullable<Parameters<typeof characterToFormData>[1]>['slots'];

interface HeroSeedSyncInput {
    characterId: string;
    seed: {
        value: HeroSeed | null;
        set(
            next: HeroSeed | ((prev: HeroSeed | null) => HeroSeed | null)
        ): void;
    };
    query: ReturnType<typeof useCharacter>;
    form: {
        toFormData(
            row: Partial<Character> & { race: string }
        ): CharacterFormData;
        set(
            next:
                | CharacterFormData
                | ((prev: CharacterFormData) => CharacterFormData)
        ): void;
        setEquipped(equipped: EquippedItems): void;
    };
    slots?: Slots;
}

/** Fills the form from the stored hero and follows changes made to it elsewhere */
export function useHeroSeedSync({
    characterId,
    seed: { value: seed, set: setSeed },
    query,
    form: { toFormData, set: setFormData, setEquipped },
    slots,
}: HeroSeedSyncInput) {
    const rebaseOnFresh = async () => {
        const { data } = await query.refetch();

        if (!data || !seed) return;

        const fresh = toFormData(data);

        setFormData((prev) => rebaseFormData(seed.data, prev, fresh));
        setSeed({ id: characterId, data: fresh, row: data });
    };

    const mergeLevelUp = (updated: Character) => {
        const merge = (prev: CharacterFormData) =>
            mergeLevelUpIntoForm(prev, updated, { slots });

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

    return { rebaseOnFresh, mergeLevelUp };
}

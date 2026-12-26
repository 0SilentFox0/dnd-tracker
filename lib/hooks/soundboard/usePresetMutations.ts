'use client';

import { useQueryClient } from '@tanstack/react-query';

import { soundKeys } from './keys';

import {
    createPreset,
    deletePreset,
    reorderPresets,
    updatePreset,
} from '@/lib/api/sound-library';
import { isLastInScope, useCrudMutation } from '@/lib/hooks/common';
import type { SoundLibrary } from '@/types/media/soundboard';

const PRESET_SCOPE = 'sound-presets';

export function usePresetMutations() {
    const queryClient = useQueryClient();

    const invalidateKeys = [soundKeys.library()];

    const create = useCrudMutation({
        mutationFn: (name: string) => createPreset(name),
        invalidateKeys,
    });

    const update = useCrudMutation({
        mutationFn: ({
            id,
            patch,
        }: {
            id: string;
            patch: { name?: string; slots?: (string | null)[] };
        }) => updatePreset(id, patch),
        // the next change of the slots is built from the cache, not from the answer
        onMutate: async ({ id, patch }) => {
            await queryClient.cancelQueries({ queryKey: soundKeys.library() });
            queryClient.setQueryData<SoundLibrary>(
                soundKeys.library(),
                (library) =>
                    library && {
                        ...library,
                        presets: library.presets.map((p) =>
                            p.id === id ? { ...p, ...patch } : p
                        ),
                    }
            );
        },
        // a reload between two queued saves would bring back what the second one changed
        onSettled: () => {
            if (isLastInScope(queryClient, PRESET_SCOPE))
                void queryClient.invalidateQueries({
                    queryKey: soundKeys.library(),
                });
        },
        scope: { id: PRESET_SCOPE },
    });

    const remove = useCrudMutation({
        mutationFn: (id: string) => deletePreset(id),
        invalidateKeys,
    });

    const reorder = useCrudMutation({
        mutationFn: (ids: string[]) => reorderPresets(ids),
        invalidateKeys,
    });

    return { create, update, remove, reorder };
}

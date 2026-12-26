'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import type { SceneReading } from './useSceneReading';

import {
    type ScenarioEditSession,
    useDeskKeys,
    type useDeskZones,
} from '@/lib/hooks/scenario';
import type { ScenarioPage } from '@/types/campaign/scenario';

/** The page's keyboard; returns the state of the dialog that lists the keys. */
export function useSceneKeys({
    campaignId,
    page,
    edit,
    reading: { goSection, neighbours },
    zones,
    playing,
}: {
    campaignId: string;
    page: ScenarioPage;
    edit: ScenarioEditSession;
    reading: SceneReading;
    zones: ReturnType<typeof useDeskZones>;
    playing: boolean;
}) {
    const [open, setOpen] = useState(false);

    const router = useRouter();

    const editing = !!edit.base;

    const { focus, toggleFocus } = zones;

    const goScene = (p?: { id: string }) => {
        if (p && playing)
            router.push(`/campaigns/${campaignId}/dm/scenario/${p.id}`);
    };

    useDeskKeys({
        nextSection: editing ? undefined : () => goSection(1),
        prevSection: editing ? undefined : () => goSection(-1),
        nextScene: () => goScene(neighbours.next),
        prevScene: () => goScene(neighbours.prev),
        scenes: zones.scenes.toggle,
        panel: zones.context.toggle,
        focus: toggleFocus,
        exitFocus: focus ? toggleFocus : undefined,
        edit: editing ? () => void edit.finish() : () => edit.start(page),
        help: () => setOpen(true),
    });

    return { open, onOpenChange: setOpen };
}

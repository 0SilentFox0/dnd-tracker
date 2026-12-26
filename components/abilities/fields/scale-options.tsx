'use client';

import { createContext, useContext } from 'react';

import { useAbilityEditor } from '@/components/abilities/editor/editor-context';
import { useCampaignScales } from '@/lib/hooks/campaigns';
import { isRecord } from '@/lib/utils/common/records/is-record';
import type { Scale } from '@/lib/utils/rules/scales/schema';

/** The scales of an unsaved rules draft; without it the editor reads the campaign's stored ones */
const DraftScales = createContext<readonly Scale[] | null>(null);

export const DraftScalesProvider = DraftScales.Provider;

export function useScaleOptions(): readonly Scale[] {
    const draft = useContext(DraftScales);

    const { campaignId } = useAbilityEditor();

    const stored = useCampaignScales(draft ? '' : campaignId);

    return draft ?? stored;
}

/** The registry defaults name this id: they cannot know the campaign's scales */
const PLACEHOLDER = 'fatigue';

function renamed<T>(node: T, id: string): T {
    if (Array.isArray(node)) return node.map((n) => renamed(n, id)) as T;

    if (!isRecord(node)) return node;

    return Object.fromEntries(
        Object.entries(node).map(([key, value]) => [
            key,
            key === 'scale' && value === PLACEHOLDER ? id : renamed(value, id),
        ])
    ) as T;
}

/** Points a freshly created effect, condition or trigger at the first campaign scale */
export function useScaleDefaults(): <T>(created: T) => T {
    const scales = useScaleOptions();

    return (created) =>
        !scales.length || scales.some((s) => s.id === PLACEHOLDER)
            ? created
            : renamed(created, scales[0].id);
}

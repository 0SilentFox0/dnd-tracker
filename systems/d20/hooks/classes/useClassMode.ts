'use client';

import { useCallback, useMemo } from 'react';

import { useClasses } from './useClasses';

import { useCampaignRules } from '@/lib/hooks/systems-kit';
import { resolveClassEntries } from '@/systems/d20/rules/classes/entries';
import { classesById } from '@/systems/d20/rules/classes/lookup';
import type { D20ClassMode, GameClassData } from '@/systems/d20/types/classes';
import type { StoredClassEntry } from '@/types/characters/hero-classes';

const NO_CLASSES: GameClassData[] = [];

export function useClassMode(campaignId: string): D20ClassMode {
    const rules = useCampaignRules(campaignId);

    const enabled = !!rules.data?.classes.enabled;

    const { data: classes = NO_CLASSES, isPending } = useClasses(campaignId, {
        enabled,
    });

    const byId = useMemo(() => classesById(classes), [classes]);

    const entriesOf = useCallback(
        (stored: readonly StoredClassEntry[]) =>
            resolveClassEntries(stored, byId),
        [byId]
    );

    return {
        entriesOf,
        enabled,
        classes,
        byId,
        pending: rules.isPending || (enabled && isPending),
    };
}

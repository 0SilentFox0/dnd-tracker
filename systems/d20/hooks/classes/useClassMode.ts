'use client';

import { useMemo } from 'react';

import { useClasses } from './useClasses';

import { useCampaignRules } from '@/lib/hooks/systems-kit';
import { classesById } from '@/systems/d20/rules/classes/lookup';
import type { GameClassData, HeroClassMode } from '@/types/classes';

const NO_CLASSES: GameClassData[] = [];

export function useClassMode(campaignId: string): HeroClassMode {
    const rules = useCampaignRules(campaignId);

    const enabled = !!rules.data?.classes.enabled;

    const { data: classes = NO_CLASSES, isPending } = useClasses(campaignId, {
        enabled,
    });

    const byId = useMemo(() => classesById(classes), [classes]);

    return {
        enabled,
        classes,
        byId,
        pending: rules.isPending || (enabled && isPending),
    };
}

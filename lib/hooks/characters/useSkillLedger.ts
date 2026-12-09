'use client';

import { useCallback } from 'react';

import type { ChoiceRefsView } from './useChoiceRefs';

import type { AbilityKey } from '@/lib/constants/abilities';
import { useCampaignRules } from '@/lib/hooks/campaigns';
import {
    nextManualLevel,
    type SkillLevel,
} from '@/lib/utils/characters/skills';
import {
    type SkillLedgerView,
    skillLedgerView,
} from '@/lib/utils/characters/skills/view';
import type { ChoicesState } from '@/types/choices';

export interface SkillLedgerOptions {
    campaignId: string;
    refs: ChoiceRefsView;
    state: ChoicesState;
    classMode: boolean;
    level: number;
    scores: Record<AbilityKey, number>;
    manual?: unknown;
    setSkillLevel?: (skill: string, level: SkillLevel) => void;
}

export function useSkillLedger({
    campaignId,
    refs,
    state,
    classMode,
    level,
    scores,
    manual,
    setSkillLevel,
}: SkillLedgerOptions): {
    view: SkillLedgerView | null;
    cycle?: (skill: string) => void;
} {
    const { data: rules } = useCampaignRules(campaignId);

    const cycle = useCallback(
        (skill: string) =>
            setSkillLevel?.(
                skill,
                nextManualLevel(
                    (manual as Record<string, unknown> | undefined)?.[skill]
                )
            ),
        [manual, setSkillLevel]
    );

    return {
        view: rules
            ? skillLedgerView({
                  rules,
                  level,
                  scores,
                  state,
                  refs,
                  classMode,
                  manual,
              })
            : null,
        cycle: setSkillLevel ? cycle : undefined,
    };
}

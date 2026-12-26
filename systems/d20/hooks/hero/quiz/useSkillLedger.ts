'use client';

import { useCallback, useMemo } from 'react';

import type { AbilityKey } from '@/lib/constants/abilities';
import { useCampaignRules } from '@/lib/hooks/systems-kit';
import { nextManualLevel, type SkillLevel } from '@/lib/utils/systems-kit/hero';
import { type SkillLedgerView } from '@/lib/utils/systems-kit/hero';
import type { ChoiceRefsView } from '@/systems/d20/hooks/hero/useChoiceRefs';
import { skillLedgerView } from '@/systems/d20/rules/hero/skill-view';
import type { ChoicesState } from '@/systems/d20/types/choices';

export interface SkillLedgerOptions {
    campaignId: string;
    refs: ChoiceRefsView;
    state: ChoicesState;
    classMode: boolean;
    level: number;
    scores: Record<AbilityKey, number>;
    manual?: unknown;
    setSkillLevel?: (skill: string, level: SkillLevel) => void;
    levels?: readonly SkillLevel[];
    enabled?: boolean;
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
    levels,
    enabled = true,
}: SkillLedgerOptions): {
    view: SkillLedgerView | null;
    cycle?: (skill: string) => void;
} {
    const { data: rules } = useCampaignRules(campaignId);

    const view = useMemo(
        () =>
            rules && enabled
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
        [rules, enabled, level, scores, state, refs, classMode, manual]
    );

    const cycle = useCallback(
        (skill: string) =>
            setSkillLevel?.(
                skill,
                nextManualLevel(
                    (manual as Record<string, unknown> | undefined)?.[skill],
                    view?.rows.find((r) => r.skill === skill)?.level,
                    levels
                )
            ),
        [manual, setSkillLevel, view, levels]
    );

    return { view, cycle: setSkillLevel ? cycle : undefined };
}

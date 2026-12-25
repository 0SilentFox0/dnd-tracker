'use client';

import { useMemo } from 'react';

import { useBattleSceneData } from '@/lib/hooks/battle/scene/useBattleScene';
import { useSpells } from '@/lib/hooks/spells';
import { useUnits } from '@/lib/hooks/units';
import { choiceNeeded, type SpellFlowState } from '@/lib/utils/battle/flows';
import { formsAllowedForAll } from '@/lib/utils/battle/transform/form-rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';

export interface CastChoice {
    id: string;
    label: string;
}

export interface CastChoices {
    kind: 'unit' | 'spell';
    options: CastChoice[];
    perTarget?: { targetId: string; name: string; options: CastChoice[] }[];
}

export function useCastChoices(
    state: SpellFlowState,
    targets: BattleParticipant[],
    caster: BattleParticipant | null | undefined
): CastChoices | null {
    const { campaignId, battle } = useBattleSceneData();

    const rated = !!ruleSystemOf(battle.rules).progression.unitRating;

    const choice = state.pick?.choice;

    const needed = choiceNeeded(state);

    const { data: units = [] } = useUnits(campaignId, undefined, {
        enabled: needed && choice?.kind === 'unit',
    });

    const { data: spells = [] } = useSpells(campaignId, {
        enabled: needed && choice?.kind === 'spell',
    });

    return useMemo(() => {
        if (!choice || !needed) return null;

        if (choice.kind === 'spell')
            return {
                kind: 'spell',
                options: spells
                    .filter(
                        (s) =>
                            s.level <= choice.maxLevel &&
                            s.id !== state.pick?.spellId
                    )
                    .sort(
                        (a, b) =>
                            a.level - b.level || a.name.localeCompare(b.name)
                    )
                    .map((s) => ({
                        id: s.id,
                        label: `${s.level} · ${s.name}`,
                    })),
            };

        const { effect } = choice;

        const ordered = [...units].sort(
            (x, y) =>
                (x.cr ?? 0) - (y.cr ?? 0) || x.name.localeCompare(y.name)
        );

        const optionsFor = (forTargets: BattleParticipant[]): CastChoice[] =>
            !caster
                ? []
                : formsAllowedForAll(
                      effect,
                      ordered.map((u) => ({
                          id: u.id,
                          cr: u.cr,
                          creatureType: u.statblock?.creatureType,
                          name: u.name,
                      })),
                      caster,
                      forTargets
                  ).map((u) => ({
                      id: u.id,
                      label: rated ? `CR ${u.cr ?? 0} · ${u.name}` : u.name,
                  }));

        const chosen = targets.filter((t) =>
            state.targetIds.includes(t.basicInfo.id)
        );

        if (effect.perTarget)
            return {
                kind: 'unit',
                options: [],
                perTarget: chosen.map((t) => ({
                    targetId: t.basicInfo.id,
                    name: t.basicInfo.name,
                    options: optionsFor([t]),
                })),
            };

        return {
            kind: 'unit',
            options: chosen.length ? optionsFor(chosen) : [],
        };
    }, [
        choice,
        needed,
        rated,
        spells,
        units,
        targets,
        caster,
        state.targetIds,
        state.pick?.spellId,
    ]);
}

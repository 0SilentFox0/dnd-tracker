import { useMemo } from 'react';

import { PrimaryAbilityPicker } from './PrimaryAbilityPicker';

import { AbilityMethodPicker } from '@/components/characters/abilities/AbilityMethodPicker';
import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import { useAbilityMethod } from '@/lib/hooks/characters/useAbilityMethod';
import { useClassMode } from '@/systems/d20/hooks/classes';
import type { CharacterFormBindings } from '@/lib/utils/characters/form/bindings';
import {
    type AbilityScores,
    recommendedPriority,
} from '@/lib/utils/characters/generate';
import { AbilityScoresGrid } from '@/systems/d20/ui/stats/AbilityScoresGrid';

type Binding = CharacterFormBindings['abilityScores'];

interface AbilityMethodsConfig {
    campaignId: string;
    classId?: string;
    archetype?: string | null;
}

interface CharacterAbilityScoresProps {
    abilityScores: Binding;
    withPrimary?: boolean;
    methods?: AbilityMethodsConfig;
}

const DEFAULT_SCORE = 10;

function AbilityMethods({
    abilityScores: { data, set },
    config: { campaignId, classId, archetype },
}: {
    abilityScores: Binding;
    config: AbilityMethodsConfig;
}) {
    const { classes } = useClassMode(campaignId);

    const priority = useMemo(
        () =>
            recommendedPriority({
                cls: classes.find((c) => c.id === classId),
                archetype,
            }),
        [classes, classId, archetype]
    );

    const scores = Object.fromEntries(
        ABILITY_KEYS.map((k) => [k, data[k] ?? DEFAULT_SCORE])
    ) as AbilityScores;

    const model = useAbilityMethod({
        scores,
        setScores: (next) =>
            Object.entries(next).forEach(([k, v]) => set(k as AbilityKey, v)),
        priority,
        validate: false,
    });

    return (
        <AbilityMethodPicker scores={scores} model={model} showCells={false} />
    );
}

export function CharacterAbilityScores({
    abilityScores,
    withPrimary = false,
    methods,
}: CharacterAbilityScoresProps) {
    const { data, set } = abilityScores;

    return (
        <div data-slot="ability-scores" className="w-full space-y-4">
            {methods && (
                <AbilityMethods
                    abilityScores={abilityScores}
                    config={methods}
                />
            )}
            <AbilityScoresGrid data={data} set={set} showModifier />
            {withPrimary && (
                <PrimaryAbilityPicker
                    value={data.primaryAbility}
                    onChange={(v) => set('primaryAbility', v)}
                />
            )}
        </div>
    );
}

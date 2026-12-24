'use client';

import { AbilityFlow } from '../flow/AbilityFlow';

import { useAbilityText } from '@/lib/hooks/abilities';
import { summarizeAbility } from '@/lib/utils/abilities/summary';
import type { RecipeResult } from '@/lib/utils/abilities/templates';

export function RecipePreview({ result }: { result: RecipeResult }) {
    const text = useAbilityText();

    if ('ability' in result)
        return (
            <AbilityFlow
                summary={summarizeAbility({ id: '', ...result.ability })}
                variant="card"
                as="span"
            />
        );

    return (
        <span className="text-xs font-normal text-hud-muted">
            {result.spell.map((e) => text.effect(e)).join(' · ')}
        </span>
    );
}

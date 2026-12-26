'use client';

import { useCallback } from 'react';

import { useSpellLabels } from '@/lib/hooks/spells/text/useSpellLabels';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { readSpellDefinition } from '@/lib/utils/spells/model/read';
import type { Spell } from '@/types/content/spells';

export type SpellMechanicsSource = Pick<Spell, 'id'> &
    Partial<
        Pick<
            Spell,
            'dice' | 'cost' | 'targeting' | 'resolution' | 'spellEffects'
        >
    > & { raceModifiers?: unknown };

// outside the barrel: pulls in zod, and the barrel lands in battle and player-profile entry chunks
export function useSpellMechanics() {
    const t = useTranslator();

    const { targeting, resolution, cost } = useSpellLabels();

    const mechanics = useCallback(
        (spell: SpellMechanicsSource): string[] => {
            const def = readSpellDefinition({
                id: spell.id,
                dice: spell.dice,
                cost: spell.cost,
                targeting: spell.targeting,
                resolution: spell.resolution,
                spellEffects: spell.spellEffects,
                raceModifiers: spell.raceModifiers,
            });

            return [
                targeting(def.targeting),
                def.dice > 0
                    ? t('spells.mechanics.dice', { dice: def.dice })
                    : t('spells.mechanics.noDice'),
                ...(def.resolution.kind === 'save'
                    ? [resolution(def.resolution)]
                    : []),
                ...(def.cost === 'bonusAction' ? [cost(def.cost)] : []),
            ];
        },
        [t, targeting, resolution, cost]
    );

    return mechanics;
}

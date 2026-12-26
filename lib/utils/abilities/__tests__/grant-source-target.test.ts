import { describe, expect, it } from 'vitest';

import { makeParticipant, resolved } from './fixtures';

import { CombatStatus } from '@/lib/constants/battle';
import { resolveTargetIds } from '@/lib/utils/abilities/engine/core/run/targets';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { AbilityEvent } from '@/types/abilities';

const event = { type: 'roundStart' } as AbilityEvent;

const ability = resolved({
    trigger: { event: 'roundStart' },
    effects: [],
});

const grantedBy = { casterId: 'c', effectId: 'carrier' };

describe('grantSource target', () => {
    it('resolves to the granting caster', () => {
        const ps = [makeParticipant({ id: 'h' }), makeParticipant({ id: 'c' })];

        expect(
            resolveTargetIds('grantSource', 'h', event, ps, {
                ability: { ...ability, grantedBy },
                rules: DEFAULT_RULES,
            })
        ).toEqual(['c']);
    });

    it('is empty when the caster is dead', () => {
        const c = makeParticipant({ id: 'c', hp: 0 });

        const dead = {
            ...c,
            combatStats: { ...c.combatStats, status: CombatStatus.DEAD },
        };

        expect(
            resolveTargetIds(
                'grantSource',
                'h',
                event,
                [makeParticipant({ id: 'h' }), dead],
                {
                    ability: { ...ability, grantedBy },
                    rules: DEFAULT_RULES,
                }
            )
        ).toEqual([]);
    });

    it('is empty for an ability that was not granted', () => {
        const ps = [makeParticipant({ id: 'h' }), makeParticipant({ id: 'c' })];

        expect(
            resolveTargetIds('grantSource', 'h', event, ps, {
                ability,
                rules: DEFAULT_RULES,
            })
        ).toEqual([]);
    });
});

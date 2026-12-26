import { describe, expect, it } from 'vitest';

import { makeParticipant, resolved } from './fixtures';

import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { FEAT_MECHANICS } from '@/scripts/templates/systems/d20/srd/overrides/feats';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

const RULES = {
    ...DEFAULT_RULES,
    conditions: {
        ...DEFAULT_RULES.conditions,
        custom: [
            {
                key: 'custom:shadow-form',
                name: 'Shadow Form',
                description: '',
                markers: [],
            },
        ],
    },
} as typeof DEFAULT_RULES;

const abilities = (
    FEAT_MECHANICS['srd-2024_boon-of-the-night-spirit'].abilities ?? []
)
    .filter((a) => a.id.startsWith('shadowy-form'))
    .map((a) => resolved({ id: a.id, name: a.name, ...a.core }));

const bearer = (): BattleParticipant => {
    const p = makeParticipant({ id: 'n' });

    return {
        ...p,
        battleData: {
            ...p.battleData,
            position: { x: 2, y: 2 },
            resolvedAbilities: abilities,
        },
    };
};

const mapIn = (
    ambientLight: 'bright' | 'dim' | 'darkness'
): BattleMapConfig => ({
    cols: 8,
    rows: 8,
    background: null,
    opacity: 0.3,
    ambientLight,
});

const fire = (
    ps: BattleParticipant[],
    light: 'bright' | 'dim' | 'darkness',
    event: 'turnStart' | 'moved'
) =>
    runAbilities(
        ps,
        event === 'turnStart'
            ? { type: 'turnStart', actorId: 'n' }
            : { type: 'moved', actorId: 'n', targetId: 'n', forced: false },
        { round: 1, rng: () => 0.5, map: mapIn(light), rules: RULES }
    ).participants;

const resistance = (ps: BattleParticipant[], type: string) =>
    collectModifiers(ps, 'n', { flag: 'resistance' }).flags.some(
        (f) => f.flag === 'resistance' && f.damageType === type
    );

describe('boon of the night spirit: Shadowy Form', () => {
    it.each(['turnStart', 'moved'] as const)(
        'resists all but psychic and radiant in dim light on %s',
        (event) => {
            const ps = fire([bearer()], 'dim', event);

            expect(resistance(ps, 'fire')).toBe(true);
            expect(resistance(ps, 'slashing')).toBe(true);
            expect(resistance(ps, 'psychic')).toBe(false);
            expect(resistance(ps, 'radiant')).toBe(false);
        }
    );

    it('drops the resistances when the bearer ends up in bright light', () => {
        const dim = fire([bearer()], 'dim', 'turnStart');

        expect(resistance(dim, 'fire')).toBe(true);

        const bright = fire(dim, 'bright', 'moved');

        expect(resistance(bright, 'fire')).toBe(false);
        expect(resistance(bright, 'thunder')).toBe(false);
    });

    it('bright light alone grants nothing', () => {
        expect(
            resistance(fire([bearer()], 'bright', 'turnStart'), 'fire')
        ).toBe(false);
    });
});

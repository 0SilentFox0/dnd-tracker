import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { wfrpAbilitiesOf } from '@/systems/wfrp/rules/combat/participant';
import { trait } from '@/systems/wfrp/rules/traits/__tests__/fixtures';
import { groupKey } from '@/systems/wfrp/rules/traits/creature-group';
import { wfrpPsychology } from '@/systems/wfrppsychology/rules/psychology';
import type { BattleParticipant } from '@/types/battle';

const HERO = {
    ...DEFAULT_CHARACTERISTICS,
    base: { ...DEFAULT_CHARACTERISTICS.base, wp: 40 },
};

const make = (
    id: string,
    side: ParticipantSide,
    effects: unknown[] = [],
    creatureType?: string
): BattleParticipant => {
    const p = makeParticipant({
        id,
        side,
        abilities: effects.length ? [trait(effects, { key: `t-${id}` })] : [],
    });

    return {
        ...p,
        abilities: {
            ...p.abilities,
            ...wfrpAbilitiesOf(HERO),
            ...(creatureType && { creatureType }),
        },
    };
};

const fearless = (group: string) => ({
    kind: 'wfrpFearless',
    group: groupKey(group),
});

const threat = (psychology: 'fear' | 'terror') => ({
    kind: 'wfrpPsychology',
    psychology,
    value: 1,
});

const run = (hero: BattleParticipant, monster: BattleParticipant) =>
    wfrpPsychology([hero, monster], { round: 1, rng: () => 0.5 });

describe('unafraid (IMM-1)', () => {
    it('Beasts: no Fear test from a Beasts enemy', () => {
        const r = run(
            make('h', ParticipantSide.ALLY, [fearless('Beasts')]),
            make('m', ParticipantSide.ENEMY, [threat('fear')], 'Beasts')
        );

        expect(r.testerIds).toEqual([]);
    });

    it('Beasts: no Terror test from a Beasts enemy either', () => {
        const r = run(
            make('h', ParticipantSide.ALLY, [fearless('Beasts')]),
            make('m', ParticipantSide.ENEMY, [threat('terror')], 'Beasts')
        );

        expect(r.testerIds).toEqual([]);
    });

    it('Beasts: a Raiders enemy is still tested', () => {
        const r = run(
            make('h', ParticipantSide.ALLY, [fearless('Beasts')]),
            make('m', ParticipantSide.ENEMY, [threat('fear')], 'Raiders')
        );

        expect(r.testerIds).toEqual(['h']);
    });

    it('Raiders: a Raiders enemy is not tested', () => {
        const r = run(
            make('h', ParticipantSide.ALLY, [fearless('Raiders')]),
            make('m', ParticipantSide.ENEMY, [threat('fear')], 'Raiders')
        );

        expect(r.testerIds).toEqual([]);
    });

    it('without the talent a Beasts enemy is tested', () => {
        const r = run(
            make('h', ParticipantSide.ALLY),
            make('m', ParticipantSide.ENEMY, [threat('fear')], 'Beasts')
        );

        expect(r.testerIds).toEqual(['h']);
    });
});

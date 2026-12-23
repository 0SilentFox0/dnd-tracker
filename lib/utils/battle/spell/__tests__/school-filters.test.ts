import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { castSpell } from '@/lib/utils/battle/spell';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    HEROES,
    packSpell,
} from '@/lib/utils/templates/__tests__/fixtures/heroes-pack';

const CHAOS = 'chaos';

const vulnerable = resolved({
    trigger: { event: 'passive' },
    effects: [
        {
            kind: 'flag',
            flag: 'resistance',
            damageType: 'spell',
            percent: -25,
            school: CHAOS,
        },
    ],
});

const absorb = resolved({
    trigger: { event: 'passive' },
    effects: [
        { kind: 'flag', flag: 'spellAbsorb', school: CHAOS, percent: 50 },
    ],
});

function hitWith(key: string, targetAbilities: ReturnType<typeof resolved>[]) {
    const caster = makeParticipant({ id: 'c' });

    const target = makeParticipant({
        id: 't',
        side: ParticipantSide.ENEMY,
        hp: 100,
        maxHp: 100,
        abilities: targetAbilities,
    });

    const r = castSpell({
        rules: DEFAULT_RULES,
        caster,
        spell: packSpell(key),
        targetIds: ['t'],
        allParticipants: [caster, target],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [10, 10, 10],
        rng: seq(0.5),
        isDMCast: true,
    });

    return r.allParticipantsUpdated.find((p) => p.basicInfo.id === 't')
        ?.combatStats.currentHp as number;
}

const otherSchool = HEROES.rows('spells')
    .map(({ slug }) => packSpell(slug))
    .find(
        ({ groupId, definition }) =>
            groupId !== CHAOS &&
            definition.effects.some((e) => e.kind === 'dealDamage') &&
            definition.targeting.kind === 'enemy'
    )?.id;

describe('шкільні фільтри заклинань', () => {
    const plainLoss = 100 - hitWith('eldritch-arrow', []);

    it('вразливість до Хаосу: +25 % від заклинань Хаосу, інші школи без змін', () => {
        expect(packSpell('eldritch-arrow').groupId).toBe(CHAOS);
        expect(100 - hitWith('eldritch-arrow', [vulnerable])).toBe(
            Math.floor(plainLoss * 1.25)
        );

        if (!otherSchool) throw new Error('no non-chaos damage spell');

        expect(hitWith(otherSchool, [vulnerable])).toBe(
            hitWith(otherSchool, [])
        );
    });

    it('поглинання: лікує частину шкоди від заклинання Хаосу, не від інших шкіл', () => {
        expect(plainLoss).toBeGreaterThan(0);

        const loss = 100 - hitWith('eldritch-arrow', [absorb]);

        expect(loss).toBe(plainLoss - Math.floor(plainLoss / 2));

        expect(hitWith(otherSchool ?? '', [absorb])).toBe(
            hitWith(otherSchool ?? '', [])
        );
    });
});

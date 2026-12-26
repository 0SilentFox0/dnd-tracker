import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { grantPassive } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { castSpell } from '@/lib/utils/battle/spell';
import { verbalCastBlocked } from '@/lib/utils/battle/spell/cast/steps/spell-failure';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const caster = (somaticOnly = true): BattleParticipant => {
    const c = grantPassive(makeParticipant({ id: 'c' }), [
        {
            kind: 'flag',
            flag: 'spellFailure',
            percent: 25,
            ...(somaticOnly && { somaticOnly: true as const }),
        },
    ]);

    return {
        ...c,
        spellcasting: {
            ...c.spellcasting,
            spellSlots: { '1': { max: 2, current: 2 } },
        },
    };
};

const foe = makeParticipant({
    id: 't',
    side: ParticipantSide.ENEMY,
    hp: 40,
    maxHp: 40,
});

const bolt = (s: boolean): CastableSpell => ({
    id: 'sp',
    name: 'Bolt',
    level: 1,
    groupId: null,
    components: { v: true, s, m: false },
    definition: {
        dice: 0,
        cost: 'action',
        targeting: { kind: 'enemy' },
        resolution: { kind: 'auto' },
        effects: [
            { kind: 'dealDamage', amount: 10, damageType: 'fire' },
        ],
        raceModifiers: [],
    },
});

const cast = (c: BattleParticipant, spell: CastableSpell, roll: number) => {
    const r = castSpell({
        rules: DEFAULT_RULES,
        caster: c,
        spell,
        targetIds: ['t'],
        allParticipants: [c, foe],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [],
        rng: () => roll,
    });

    const all = r.allParticipantsUpdated as BattleParticipant[];

    return {
        hp: all.find((p) => p.basicInfo.id === 't')!.combatStats.currentHp,
        c: all.find((p) => p.basicInfo.id === 'c')!,
    };
};

describe('spellFailure flag', () => {
    it('a failed roll on a somatic spell spends the slot and action without effect', () => {
        const out = cast(caster(), bolt(true), 0.1);

        expect(out.hp).toBe(40);
        expect(out.c.spellcasting.spellSlots['1'].current).toBe(1);
        expect(out.c.actionFlags.hasUsedAction).toBe(true);
    });

    it('a roll at or above the percent lets the spell through', () => {
        const out = cast(caster(), bolt(true), 0.25);

        expect(out.hp).toBe(30);
    });

    it('a DM or legendary cast does not roll the flag', () => {
        const c = caster();

        for (const own of [{ isDMCast: true }, { isLegendaryCast: true }]) {
            const r = castSpell({
                rules: DEFAULT_RULES,
                caster: c,
                spell: bolt(true),
                targetIds: ['t'],
                allParticipants: [c, foe],
                currentRound: 1,
                battleId: 'b',
                diceRolls: [],
                rng: () => 0.1,
                ...own,
            });

            const t = (r.allParticipantsUpdated as BattleParticipant[]).find(
                (p) => p.basicInfo.id === 't'
            );

            expect(t?.combatStats.currentHp).toBe(30);
        }
    });

    it('somaticOnly skips spells without an S component', () => {
        expect(cast(caster(), bolt(false), 0.1).hp).toBe(30);
        expect(cast(caster(false), bolt(false), 0.1).hp).toBe(40);
    });

    it('without the flag the rng is not consumed', () => {
        const c = makeParticipant({ id: 'c' });

        const spy = { n: 0 };

        const r = castSpell({
            rules: DEFAULT_RULES,
            caster: {
                ...c,
                spellcasting: {
                    ...c.spellcasting,
                    spellSlots: { '1': { max: 2, current: 2 } },
                },
            },
            spell: bolt(true),
            targetIds: ['t'],
            allParticipants: [c, foe],
            currentRound: 1,
            battleId: 'b',
            diceRolls: [],
            rng: () => {
                spy.n += 1;

                return 0.1;
            },
        });

        expect(r.success).toBe(true);
        expect(spy.n).toBe(0);
    });
});

describe('spellFailure verbalOnly', () => {
    const muted = (): BattleParticipant => {
        const c = grantPassive(makeParticipant({ id: 'c' }), [
            {
                kind: 'flag',
                flag: 'spellFailure',
                percent: 100,
                verbalOnly: true,
            },
        ]);

        return {
            ...c,
            spellcasting: {
                ...c.spellcasting,
                spellSlots: { '1': { max: 2, current: 2 } },
            },
        };
    };

    const quiet = (): CastableSpell => ({
        ...bolt(true),
        components: { v: false, s: true, m: false },
    });

    it('a verbal spell is blocked up front, a somatic-only one is allowed', () => {
        const c = muted();

        expect(verbalCastBlocked(c, [c], bolt(true))).toBe(true);
        expect(verbalCastBlocked(c, [c], quiet())).toBe(false);
    });

    it('a partial chance is rolled, not rejected up front', () => {
        const c = grantPassive(makeParticipant({ id: 'c' }), [
            { kind: 'flag', flag: 'spellFailure', percent: 50, verbalOnly: true },
        ]);

        expect(verbalCastBlocked(c, [c], bolt(true))).toBe(false);
    });

    it('a somatic-only spell goes through; a verbal one that slips past fails after the cost', () => {
        expect(cast(muted(), quiet(), 0.1).hp).toBe(30);

        const out = cast(muted(), bolt(true), 0.1);

        expect(out.hp).toBe(40);
        expect(out.c.spellcasting.spellSlots['1'].current).toBe(1);
    });
});

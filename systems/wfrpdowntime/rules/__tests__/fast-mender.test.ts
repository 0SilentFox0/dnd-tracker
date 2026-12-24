import { describe, expect, it } from 'vitest';

import { rollDailyRecovery } from '../heal';
import { healWoundsOf } from '../mods';
import { type PeriodHero, planPeriod } from '../plan-period';
import type { DowntimeState } from '../types';

import type { Ability } from '@/lib/utils/abilities/schema/ability';
import {
    type Characteristics,
    DEFAULT_CHARACTERISTICS,
} from '@/systems/wfrp/rules/characteristics/keys';

const rng = () => 0.5;

const fastMender: Ability = {
    id: 'a1',
    name: 'Fast Mender',
    trigger: { event: 'passive' },
    effects: [{ kind: 'wfrpDowntimeMod', endeavour: 'any', healWounds: 2 }],
} as never;

const hero = (
    id: string,
    downtime?: DowntimeState,
    over: Partial<PeriodHero> = {},
    skillAdvances: Record<string, number> = {}
): PeriodHero => {
    const characteristics: Characteristics = {
        ...DEFAULT_CHARACTERISTICS,
        skillAdvances,
        ...(downtime ? { downtime } : {}),
    };

    return { id, resources: {}, characteristics, maxHp: 12, ...over };
};

const tend: DowntimeState = {
    ailments: [],
    endeavour: { kind: 'tend', params: { patientId: 'p' } },
};

const tendOf = (patient: PeriodHero) =>
    planPeriod({
        heroes: [hero('h', tend, {}, { heal: 5 }), patient],
        days: 1,
        rules: { tables: {} },
        rng,
        periodId: 'p1',
        now: '2026-12-08',
        presets: { h: { endeavour: 25, event: 5 }, p: { event: 5 } },
    })[1];

describe('Fast Mender (HEAL-1)', () => {
    it('adds 2 Wounds to a successful daily recovery, nothing on a failure', () => {
        const base = { endurance: 40, tb: 3, rested: false, rng };

        expect(rollDailyRecovery({ ...base, presetRoll: 30 }).healed).toBe(6);
        expect(
            rollDailyRecovery({ ...base, presetRoll: 30, bonus: 2 }).healed
        ).toBe(8);
        expect(
            rollDailyRecovery({ ...base, presetRoll: 90, bonus: 2 }).healed
        ).toBe(0);
    });

    it('adds 2 Wounds to a Heal endeavour on a bearer patient', () => {
        const plain = tendOf(hero('p', undefined, { resources: { hp: 2 } }));

        const mended = tendOf(
            hero('p', undefined, {
                resources: { hp: 2 },
                talentAbilities: [fastMender],
            })
        );

        expect(mended.resources.hp).toBe((plain.resources.hp ?? 0) + 2);
    });

    it('sums the bonus per rank and ignores other abilities', () => {
        expect(healWoundsOf([fastMender, fastMender])).toBe(4);
        expect(healWoundsOf([])).toBe(0);
        expect(healWoundsOf(undefined)).toBe(0);
    });
});

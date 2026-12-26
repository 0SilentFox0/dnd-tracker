import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import type { Effect } from '@/lib/utils/abilities/schema';
import { grantPassive } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { fireTrigger } from '@/lib/utils/battle/spell/zones/fire';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { initialRules } from '@/lib/utils/rules/initial-rules';
import { parseRules, type Ruleset } from '@/lib/utils/rules/schema';
import type { ZoneTrigger } from '@/lib/utils/spells/model/schema';

const dnd5e = parseRules(initialRules({ key: 'dnd5e' }));

const resistance = (percent: number, damageType = 'poison'): Effect =>
    ({ kind: 'flag', flag: 'resistance', damageType, percent }) as Effect;

const cloud = (over: Record<string, unknown> = {}): ZoneTrigger =>
    ({
        effects: [
            {
                kind: 'dealDamage',
                amount: { spellRoll: 100 },
                damageType: 'poison',
                ...over,
            },
        ],
    }) as ZoneTrigger;

function lost(
    passives: Effect[],
    {
        trigger = cloud(),
        rules = dnd5e,
        casterPassives = [] as Effect[],
        dc,
    }: {
        trigger?: ZoneTrigger;
        rules?: Ruleset;
        casterPassives?: Effect[];
        dc?: number;
    } = {}
) {
    const victim = makeParticipant({
        id: 'victim',
        side: ParticipantSide.ENEMY,
        hp: 50,
        maxHp: 50,
    });

    const mage = makeParticipant({ id: 'mage' });

    const r = fireTrigger(
        [
            casterPassives.length
                ? grantPassive(mage, casterPassives as never)
                : mage,
            passives.length ? grantPassive(victim, passives as never) : victim,
        ],
        {
            casterId: 'mage',
            spellId: 's',
            spellName: 'Cloudkill',
            side: 'all',
            hitKey: 'k',
            ...(dc !== undefined && { dc }),
            // rng 0.5 rolls 5 on each d8
            dice: '2d8',
        },
        trigger,
        'onTurnStart',
        'victim',
        { round: 1, rng: () => 0.5, rules }
    );

    const after = r.participants.find((p) => p.basicInfo.id === 'victim')!;

    return { hp: 50 - after.combatStats.currentHp, messages: r.messages };
}

describe('a zone save that halves the damage', () => {
    // rng 0.5 rolls 11 on the d20, 4 on a d6
    const MADE = 5;

    const FAILED = 25;

    const guarded = (effects: unknown[]): ZoneTrigger =>
        ({
            save: { ability: 'dexterity' },
            saveHalf: true,
            effects,
        }) as ZoneTrigger;

    const radiant = (amount: unknown) => ({
        kind: 'dealDamage',
        amount,
        damageType: 'radiant',
    });

    const onSave = (result: string, amount: unknown) => ({
        kind: 'when',
        if: { type: 'saveResult', result },
        then: [radiant(amount)],
    });

    it.each([
        ['the spell roll', [radiant({ spellRoll: 100 })], 10, 5],
        ['a fixed number', [radiant(20)], 20, 10],
        ['own dice', [radiant('3d6')], 12, 6],
        ['a formula', [radiant({ formula: '3 + 4' })], 7, 3],
        [
            'a branch that does not ask for the save',
            [
                {
                    kind: 'when',
                    if: { type: 'actorIsEnemy' },
                    then: [radiant(20)],
                },
            ],
            20,
            10,
        ],
        [
            'branches that already split by the save are not halved twice',
            [onSave('fail', 20), onSave('success', 10)],
            20,
            10,
        ],
    ])('%s', (_name, effects, failed, made) => {
        const trigger = guarded(effects);

        expect(lost([], { trigger, dc: FAILED }).hp).toBe(failed);
        expect(lost([], { trigger, dc: MADE }).hp).toBe(made);
    });
});

describe('damage of a spell zone in 5e', () => {
    it.each([
        ['no resistance', [], 10],
        ['resistance halves', [resistance(50)], 5],
        ['immunity stops it', [resistance(100)], 0],
        ['vulnerability doubles', [resistance(-100)], 20],
        ['another type is not touched', [resistance(100, 'fire')], 10],
        ['resistance to spell damage counts', [resistance(50, 'spell')], 5],
    ])('%s', (_name, passives, expected) => {
        expect(lost(passives as Effect[]).hp).toBe(expected);
    });

    it('says who is immune', () => {
        expect(JSON.stringify(lost([resistance(100)]).messages)).toContain(
            'abilityText.log.immuneTo'
        );
    });

    it('the caster may ignore the resistance', () => {
        const ignore = {
            kind: 'flag',
            flag: 'ignoreResistance',
            damageTypes: ['poison'],
        } as Effect;

        expect(lost([resistance(50)], { casterPassives: [ignore] }).hp).toBe(
            10
        );
    });

    it('untyped damage and a kill threshold are not resisted', () => {
        const all = [resistance(100, 'all')];

        expect(
            lost(all, { trigger: cloud({ damageType: undefined }) }).hp
        ).toBe(10);
        expect(
            lost(all, { trigger: cloud({ killIfHpAtMost: 60 }) }).hp
        ).toBe(50);
    });

    it('other rule models keep their zones as they were', () => {
        expect(lost([resistance(100)], { rules: DEFAULT_RULES }).hp).toBe(10);
    });
});

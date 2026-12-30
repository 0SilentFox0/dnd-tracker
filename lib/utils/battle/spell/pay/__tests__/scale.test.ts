import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { castChoice } from '@/lib/utils/battle/spell/pay/choice';
import { paidLines } from '@/lib/utils/battle/spell/pay/lines';
import { payOptions } from '@/lib/utils/battle/spell/pay/reader';
import { castResourceOf } from '@/lib/utils/battle/spell/pay/resource';
import { spendShare } from '@/lib/utils/battle/spell/pay/share';
import { payBlockReason, spellPriceTag } from '@/lib/utils/battle/view/magic';
import { withVeiledLayer } from '@/lib/utils/battle/view/redaction/scales';
import { scaleHero, scaleRules, SECRET } from '@/lib/utils/rules/__tests__/fixtures/scale-payment';
import { stripPlayerHiddenRules } from '@/lib/utils/rules/player-hidden';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

const hero = (rules: Ruleset, value?: number): BattleParticipant => {
    const base = makeParticipant({ id: 'h', hp: 20 });

    const p = scaleHero(
        {
            ...base,
            spellcasting: {
                ...base.spellcasting,
                knownSpells: ['bolt'],
                spellSlots: { '1': { max: 4, current: 4 } },
            },
        },
        rules
    );

    return value === undefined
        ? p
        : {
              ...p,
              battleData: {
                  ...p.battleData,
                  scales: { doom: { value, min: -91, max: 97 } },
              },
          };
};

const valueOf = (p: BattleParticipant) => p.battleData.scales?.doom?.value;

const choice = (rules: Ruleset, slotKey?: string) =>
    castChoice(rules, { id: 'bolt', level: 1 }, slotKey);

const resourceOf = (rules: Ruleset, p: BattleParticipant) =>
    castResourceOf(rules, p, null)!;

describe('a scale pays for a spell', () => {
    it('empties the slots of the hero', () => {
        expect(hero(scaleRules()).spellcasting.spellSlots).toEqual({});
    });

    it.each([
        ['spend', -54, -91, -53],
        ['gain', 60, 97, 61],
    ] as const)(
        '%s: up to the bound and not past it',
        (change, fits, after, over) => {
            const rules = scaleRules('all', {}, change);

            const p = hero(rules, fits);

            const resource = resourceOf(rules, p);

            expect(resource.canCast(p, choice(rules)).ok).toBe(true);
            expect(valueOf(resource.spend(p, choice(rules)))).toBe(after);

            const past = hero(rules, change === 'spend' ? over - 2 : over);

            expect(resource.canCast(past, choice(rules))).toMatchObject({
                ok: false,
                shortage: { unit: 'scale', need: 37 },
            });
            expect(resource.options?.(past, choice(rules))).toEqual([]);
        }
    );

    it.each([
        ['no scale in the rules', { scales: { list: [] } }],
        ['a disabled scale', scaleRules('all', { enabled: false })],
        ['a scale of creatures', scaleRules('all', { appliesTo: 'units' })],
    ])('%s refuses', (_, patch) => {
        const rules = { ...scaleRules('all'), ...patch } as Ruleset;

        const p = hero(scaleRules('all'));

        expect(resourceOf(rules, p).canCast(p, choice(rules)).ok).toBe(false);
    });

    it('takes half of the price of a failed roll, and HP instead on a shortage', () => {
        const rules = scaleRules('all');

        const p = hero(rules);

        const spell = { id: 'bolt', level: 1 };

        expect(
            valueOf(spendShare(rules, p, spell, choice(rules), 'half'))
        ).toBe(83 - 19);

        const health: Ruleset = {
            ...rules,
            magicLayers: { ...rules.magicLayers, shortfall: 'health' },
        };

        const poor = hero(health, -91);

        const paid = resourceOf(health, poor).spend(
            poor,
            choice(health, 'hp:1')
        );

        expect(valueOf(paid)).toBe(-91);
        expect(paid.combatStats.currentHp).toBeLessThan(20);
    });

    it('is not burnt twice by suppression', () => {
        const rules = scaleRules();

        const p = hero(rules);

        expect(resourceOf(rules, p).remaining?.(p)).toBe(0);
    });

    it('writes the change with the visibility of the scale', () => {
        const rules = scaleRules('allies');

        const p = hero(rules);

        const after = resourceOf(rules, p).spend(p, choice(rules));

        expect(paidLines(p, after, 'Bolt', rules)).toEqual([
            {
                message: 'battleLog.magic.paidScale',
                params: {
                    name: p.basicInfo.name,
                    scale: 'Gloomtide',
                    from: 83,
                    to: 46,
                    veil: 'allies',
                },
            },
        ]);
    });

    it('a player with a hidden scale casts blind: no number, no refusal', () => {
        const rules = scaleRules();

        const seen = withVeiledLayer(hero(rules, -91), rules);

        const sent = stripPlayerHiddenRules(rules);

        expect(sent.magicLayers.scale).toBeNull();
        expect(sent.magicLayers.prices).toEqual(Array(9).fill(0));
        expect(seen.spellcasting.layer?.prices).toEqual(Array(9).fill(0));

        const resource = resourceOf(sent, seen);

        expect(resource.options?.(seen, choice(sent))).toEqual([
            {
                key: 'pay:1',
                castLevel: 1,
                left: 1,
                cost: 0,
                label: {
                    message: 'battleWizards.spell.pay.veiled',
                    params: { level: 1 },
                },
            },
        ]);
        expect(resource.canCast(seen, choice(sent, 'pay:1')).ok).toBe(true);
    });

    it('b) the book and the HUD of a player name no price', () => {
        const rules = scaleRules();

        const seen = withVeiledLayer(hero(rules), rules);

        const sent = stripPlayerHiddenRules(rules);

        const spell = { id: 'bolt', level: 1 };

        expect(spellPriceTag(sent, seen, spell)).toBeUndefined();
        expect(payBlockReason(sent, seen, spell)).toBeUndefined();
        expect(
            JSON.stringify(payOptions(sent, seen, spell))
        ).not.toMatch(SECRET);
    });

    it('a shown scale names its price', () => {
        const rules = scaleRules('all', {}, 'gain');

        expect(
            spellPriceTag(rules, hero(rules), { id: 'bolt', level: 1 })
        ).toEqual({
            message: 'battleWizards.spell.pay.price',
            params: { name: 'Gloomtide', cost: '+37' },
        });
    });

    it('a shown scale stays whole', () => {
        const rules = scaleRules('allies');

        const p = hero(rules);

        expect(withVeiledLayer(p, rules)).toBe(p);
    });
});

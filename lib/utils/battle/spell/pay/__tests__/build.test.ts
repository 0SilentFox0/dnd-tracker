import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { CombatStatus } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { refreshFromSource } from '@/lib/utils/battle/participant/sources/refresh-from-source';
import {
    addSlots,
    drainedAtStart,
    magicSpellIds,
    regenMagic,
    withMagicLayer,
} from '@/lib/utils/battle/spell/pay/build';
import {
    copyKey,
    MANA_KEY,
    spellUseKey,
} from '@/lib/utils/battle/spell/pay/keys';
import { processStartOfTurn } from '@/lib/utils/battle/turn/start/turn-start';
import {
    applyBattleResult,
    applyCharacterResources,
} from '@/lib/utils/characters/resources/battle';
import type { Ruleset } from '@/lib/utils/rules';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { MagicLayersRules } from '@/lib/utils/rules/magic-layers/schema';
import type { BattleParticipant } from '@/types/battle';

type Slots = BattleParticipant['spellcasting']['spellSlots'];

const withLayers = (
    layers: Partial<MagicLayersRules>,
    recovery: Partial<MagicLayersRules['recovery']> = {}
): Ruleset => ({
    ...DEFAULT_RULES,
    magicLayers: {
        ...DEFAULT_RULES.magicLayers,
        ...layers,
        recovery: { ...DEFAULT_RULES.magicLayers.recovery, ...recovery },
    },
});

const slot = (max: number, level?: number) => ({
    max,
    current: max,
    ...(level && { level }),
});

const WIZARD_5: Slots = { '1': slot(4), '2': slot(3), '3': slot(2) };

const WARLOCK_5: Slots = { pact: slot(2, 3) };

const hero = (slots: Slots, knownSpells: string[] = []): BattleParticipant => {
    const p = makeParticipant({ id: 'h' });

    return {
        ...p,
        abilities: { ...p.abilities, damageModel: '5e' },
        spellcasting: { ...p.spellcasting, spellSlots: slots, knownSpells },
    };
};

const mana = withLayers({ payment: 'mana' });

const poolOf = (p: BattleParticipant, key = MANA_KEY) =>
    p.battleData.pools?.[key];

const used = (p: BattleParticipant, key = MANA_KEY) =>
    p.battleData.abilityUsage?.[key]?.battle ?? 0;

const spent = (
    p: BattleParticipant,
    n: number,
    key = MANA_KEY
): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        abilityUsage: { [key]: { battle: n, round: 0, turn: 0 } },
    },
});

describe('withMagicLayer', () => {
    it('leaves a hero of the default campaign untouched', () => {
        const p = hero(WIZARD_5);

        expect(
            withMagicLayer(p, { rules: DEFAULT_RULES, stored: null })
        ).toBe(p);
    });

    it('turns the slots of a wizard into 27 mana', () => {
        const p = withMagicLayer(hero(WIZARD_5), { rules: mana, stored: null });

        expect(poolOf(p)).toEqual({ label: '', max: 27, rest: 'long' });
        expect(p.spellcasting.spellSlots).toEqual({});
        expect(p.spellcasting.layer).toMatchObject({
            pay: 'mana',
            top: 3,
            raise: true,
            tabled: true,
        });
    });

    it('returns the pact share of a warlock on a short rest', () => {
        const p = withMagicLayer(hero(WARLOCK_5), {
            rules: mana,
            stored: null,
        });

        expect(poolOf(p)).toEqual({ label: '', max: 10, rest: 'short' });
    });

    it('adds the pact share to the rule of the campaign for a multiclass', () => {
        const p = withMagicLayer(hero({ ...WIZARD_5, ...WARLOCK_5 }), {
            rules: withLayers({ payment: 'mana' }, { short: 4 }),
            stored: null,
        });

        expect(poolOf(p)).toEqual({
            label: '',
            max: 37,
            rest: 'long',
            regain: 14,
        });
    });

    it('gives a warrior the mark but no pool', () => {
        const p = withMagicLayer(hero({}), { rules: mana, stored: null });

        expect(p.spellcasting.layer?.pay).toBe('mana');
        expect(p.battleData.pools).toBeUndefined();
    });

    it('counts a formula only for one who knows a spell of level 1 and up', () => {
        const rules = withLayers({
            payment: 'mana',
            mana: {
                ...DEFAULT_RULES.magicLayers.mana,
                max: { formula: '4 + 2' },
            },
        });

        expect(magicSpellIds(rules, ['s', 't'], null)).toEqual(['s', 't']);

        const caster = hero({}, ['s']);

        expect(
            poolOf(
                withMagicLayer(caster, {
                    rules,
                    stored: null,
                    levels: { s: 1 },
                })
            )?.max
        ).toBe(6);
        expect(
            poolOf(
                withMagicLayer(caster, {
                    rules,
                    stored: null,
                    levels: { s: 0 },
                })
            )
        ).toBeUndefined();
    });

    it('gives no formula mana for a spell held only through an item or a trait', () => {
        const rules = withLayers({
            payment: 'mana',
            mana: {
                ...DEFAULT_RULES.magicLayers.mana,
                max: { formula: '12' },
            },
        });

        const p = hero({}, ['ring']);

        const fighter = {
            ...p,
            spellcasting: { ...p.spellcasting, slotSpells: [] },
        };

        expect(
            poolOf(
                withMagicLayer(fighter, {
                    rules,
                    stored: null,
                    levels: { ring: 3 },
                })
            )
        ).toBeUndefined();
    });

    it('keeps the slots when health only covers the shortfall', () => {
        const p = withMagicLayer(hero(WIZARD_5), {
            rules: withLayers({ shortfall: 'health' }),
            stored: null,
        });

        expect(p.spellcasting.spellSlots).toEqual(WIZARD_5);
        expect(p.spellcasting.layer?.pay).toBe('system');
        expect(p.battleData.pools).toBeUndefined();
    });

    it('takes the slots of a hero who pays with a scale', () => {
        const p = withMagicLayer(hero(WIZARD_5), {
            rules: withLayers({ payment: 'scale' }),
            stored: null,
        });

        expect(p.spellcasting.spellSlots).toEqual({});
        expect(p.battleData.pools).toBeUndefined();
    });

    it('drops copies beyond the places and of unknown spells', () => {
        const p = withMagicLayer(hero(WIZARD_5, ['a', 'b']), {
            rules: withLayers({ payment: 'copies' }),
            stored: {
                copies: { '3:a': 1, '3:b': 4, '1:gone': 1, '5:a': 1 },
            },
        });

        expect(p.battleData.pools).toEqual({
            [copyKey(3, 'a')]: { label: '', max: 1, rest: 'long' },
            [copyKey(3, 'b')]: { label: '', max: 1, rest: 'long' },
        });
    });

    it('builds pools of the charges already spent', () => {
        const rules: Ruleset = {
            ...withLayers({ payment: 'charges' }),
            outOfCombat: {
                ...DEFAULT_RULES.outOfCombat,
                persistResources: true,
            },
        };

        const stored = {
            charges: { [spellUseKey('a')]: { used: 2, rest: 'long' as const } },
        };

        expect(magicSpellIds(rules, ['a', 'b'], stored)).toEqual(['a']);

        const p = applyCharacterResources(
            withMagicLayer(hero(WIZARD_5, ['a']), {
                rules,
                stored,
                levels: { a: 1 },
            }),
            { resources: stored, inspiration: null },
            rules
        );

        expect(poolOf(p, spellUseKey('a'))).toEqual({
            label: '',
            max: 3,
            rest: 'long',
        });
        expect(used(p, spellUseKey('a'))).toBe(2);
    });
});

describe('addSlots', () => {
    it('adds the price of an aura slot to mana from the table', () => {
        const p = withMagicLayer(hero(WIZARD_5), { rules: mana, stored: null });

        const more = addSlots(p, [2], 1);

        expect(poolOf(more)?.max).toBe(30);
        expect(more.spellcasting.spellSlots).toEqual({});
    });

    it('changes the slots without a mark', () => {
        expect(
            addSlots(hero(WIZARD_5), [2], 1).spellcasting.spellSlots['2']
        ).toEqual({ max: 4, current: 4 });
    });
});

describe('a battle that starts empty', () => {
    const rules = withLayers({ payment: 'mana' }, { start: 'empty' });

    const built = () =>
        withMagicLayer(hero(WIZARD_5), { rules, stored: null });

    it('is drained only when asked, and nothing of it is kept', () => {
        expect(used(built())).toBe(0);

        const p = drainedAtStart(built());

        expect(used(p)).toBe(27);
        expect(applyBattleResult({}, p, rules).charges).toBeUndefined();
    });
});

describe('regenMagic', () => {
    const rules = withLayers({ payment: 'mana' }, { perRound: 3 });

    const start = () =>
        spent(
            withMagicLayer(hero(WIZARD_5), { rules, stored: null }),
            18
        );

    it('gives back once a round from the second one', () => {
        expect(used(regenMagic(start(), 1))).toBe(18);

        const second = regenMagic(start(), 2);

        expect(used(second)).toBe(15);
        expect(regenMagic(second, 2)).toBe(second);
        expect(used(regenMagic(second, 3))).toBe(12);
    });

    it('pays no debt left by a maximum that dropped', () => {
        expect(used(regenMagic(spent(start(), 34), 2))).toBe(24);
    });

    it('never goes above the maximum', () => {
        expect(used(regenMagic(spent(start(), 1), 2))).toBe(0);
    });

    it('gives nothing to one who is down', () => {
        const p = start();

        const down = {
            ...p,
            combatStats: {
                ...p.combatStats,
                status: CombatStatus.UNCONSCIOUS,
            },
        };

        expect(regenMagic(down, 2)).toBe(down);
    });
});

describe('refresh from the library', () => {
    it('keeps what was spent and the charges made in battle, takes the new mark and maximum', () => {
        const live = withMagicLayer(hero(WIZARD_5), {
            rules: mana,
            stored: null,
        });

        const fresh = withMagicLayer(hero({ ...WIZARD_5, '4': slot(1) }), {
            rules: mana,
            stored: null,
        });

        const charge = { label: '', max: 3, rest: 'long' as const };

        const out = refreshFromSource(
            {
                ...spent(live, 5),
                battleData: {
                    ...spent(live, 5).battleData,
                    pools: {
                        ...live.battleData.pools,
                        [spellUseKey('a')]: charge,
                    },
                },
            },
            fresh
        );

        expect(poolOf(out)?.max).toBe(33);
        expect(used(out)).toBe(5);
        expect(poolOf(out, spellUseKey('a'))).toEqual(charge);
        expect(out.spellcasting.layer?.top).toBe(4);
        expect(out.spellcasting.spellSlots).toEqual({});
    });
});

describe('the start of a turn', () => {
    const rules = withLayers({ payment: 'mana' }, { perRound: 3 });

    const low = () =>
        spent(
            withMagicLayer(hero(WIZARD_5), { rules, stored: null }),
            18
        );

    it('gives mana back and says how much', () => {
        const p = low();

        const out = processStartOfTurn(p, 2, [p], () => 0.5, null, rules);

        expect(used(out.participant)).toBe(15);
        expect(out.rechargeMessages).toEqual([
            {
                message: 'battleLog.magic.regen',
                params: {
                    name: p.basicInfo.name,
                    amount: 3,
                    pool: { message: 'abilityText.derived.castUnit.mana' },
                    current: 12,
                    max: 27,
                },
            },
        ]);
    });
});

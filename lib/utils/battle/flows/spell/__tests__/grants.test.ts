import { describe, expect, it } from 'vitest';

import { textOf } from '@/lib/i18n/test/text';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import {
    canCastFromSlot,
    castLevelOptions,
    costBlocked,
    defaultGrant,
    defaultSource,
    grantLabel,
    grantsFor,
    poolUsage,
    selectedGrantOf,
    sourceOptions,
} from '@/lib/utils/battle/flows/spell/grants';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant, SpellGrant } from '@/types/battle';
import type { LogLine } from '@/types/text';

const rendered = <T extends { label: LogLine }>(
    options: T[],
    locale: 'uk' | 'en' = 'uk'
) => options.map((o) => ({ ...o, label: textOf(o.label, locale) }));

const casterWith = (
    grants: SpellGrant[],
    pools: Record<string, { max: number; recharge?: number }> = {},
    extra: Partial<BattleParticipant['spellcasting']> = {}
): BattleParticipant => {
    const p = makeParticipant({ id: 'c' });

    return {
        ...p,
        spellcasting: { ...p.spellcasting, grants, ...extra },
        battleData: { ...p.battleData, pools: pools as never },
    };
};

const innate: SpellGrant = {
    spellId: 'fog',
    key: 'fog-1',
    label: 'Туман',
    pool: 'p',
    cost: 1,
    castLevel: 1,
    upcast: { maxLevel: 3, extraCost: 1 },
};

describe('grantsFor / canCastFromSlot', () => {
    it('фільтрує гранти закляття; без грантів слот дозволений, з грантом — лише slotOrGrant чи slotSpells', () => {
        const c = casterWith([innate, { spellId: 'other' }]);

        expect(grantsFor(c, 'fog')).toEqual([innate]);
        expect(grantsFor(null, 'fog')).toEqual([]);
        expect(canCastFromSlot(c, 'free')).toBe(true);
        expect(canCastFromSlot(c, 'fog')).toBe(false);
        expect(
            canCastFromSlot(
                casterWith([{ ...innate, via: 'slotOrGrant' }]),
                'fog'
            )
        ).toBe(true);
        expect(
            canCastFromSlot(
                casterWith([innate], {}, { slotSpells: ['fog'] }),
                'fog'
            )
        ).toBe(true);
    });
});

describe('selectedGrantOf / defaultGrant', () => {
    it('єдиний грант без ключа, за ключем, слот скасовує', () => {
        expect(selectedGrantOf([innate], {})).toBe(innate);
        expect(selectedGrantOf([innate], { slotKey: '1' })).toBeUndefined();
        expect(selectedGrantOf([innate], { grantKey: 'nope' })).toBeUndefined();
        expect(
            selectedGrantOf([innate, { ...innate, key: 'b' }], {
                grantKey: 'b',
            })?.key
        ).toBe('b');
        expect(
            selectedGrantOf([innate, { ...innate, key: 'b' }], {})
        ).toBeUndefined();
    });

    it('default: slotOrGrant зі слотами не підставляється, кантрип — так', () => {
        const both = { ...innate, via: 'slotOrGrant' as const };

        expect(
            defaultGrant([innate], { hasSlotChoices: true, spellLevel: 1 })
        ).toBe(innate);
        expect(
            defaultGrant([both], { hasSlotChoices: true, spellLevel: 1 })
        ).toBeUndefined();
        expect(
            defaultGrant([both], { hasSlotChoices: false, spellLevel: 1 })
        ).toBe(both);
        expect(
            defaultGrant([both], { hasSlotChoices: true, spellLevel: 0 })
        ).toBe(both);
        expect(
            defaultGrant([innate, both], {
                hasSlotChoices: false,
                spellLevel: 1,
            })
        ).toBeUndefined();
    });
});

describe('defaultSource', () => {
    const slots = [
        { key: '1', castLevel: 1, left: 1, label: 'I' },
        { key: '2', castLevel: 2, left: 1, label: 'II' },
    ];

    const other: SpellGrant = { spellId: 'fog', key: 'fog-2', pool: 'q' };

    const pick = (
        grants: SpellGrant[],
        pools: Record<string, { max: number }>,
        free = slots
    ) => {
        const { grant, slot } = defaultSource(casterWith(grants, pools), grants, {
            slots: free,
            spellLevel: 1,
        });

        return { grant: grant?.key, slot: slot?.key };
    };

    it.each([
        ['no grants: the first slot', [], {}, slots, undefined, '1'],
        ['a grant with uses', [innate], { p: { max: 1 } }, slots, 'fog-1', undefined],
        ['a spent grant, a free slot', [innate], { p: { max: 0 } }, slots, undefined, '1'],
        ['a spent grant and no slot', [innate], { p: { max: 0 } }, [], 'fog-1', undefined],
        [
            'the one of two grants that has uses',
            [innate, other],
            { p: { max: 0 }, q: { max: 1 } },
            slots,
            'fog-2',
            undefined,
        ],
        [
            'both spent: the slot',
            [innate, other],
            { p: { max: 0 }, q: { max: 0 } },
            slots,
            undefined,
            '1',
        ],
        [
            'two grants with uses stay the choice of the player',
            [innate, other],
            { p: { max: 1 }, q: { max: 1 } },
            slots,
            undefined,
            undefined,
        ],
        [
            'a legendary-only grant never pays on the own turn',
            [{ ...innate, pool: undefined, legendaryOnly: true }],
            {},
            slots,
            undefined,
            '1',
        ],
    ] as const)('%s', (_name, grants, pools, free, grant, slot) => {
        expect(pick([...grants], pools, [...free])).toEqual({ grant, slot });
    });
});

describe('poolUsage / labels', () => {
    it('пул 0/1 заряд, recharge і відпочинок', () => {
        expect(poolUsage(casterWith([], { p: { max: 1 } }), 'p')).toEqual({
            left: 1,
            max: 1,
            label: expect.anything(),
        });
        expect(
            textOf(poolUsage(casterWith([], { p: { max: 1 } }), 'p')!.label)
        ).toBe('1/1 за відпочинок');
        expect(
            textOf(
                poolUsage(casterWith([], { p: { max: 3, recharge: 5 } }), 'p')!
                    .label
            )
        ).toBe('3/3 · ⟳ 5–6');
        expect(
            textOf(
                poolUsage(casterWith([], { p: { max: 3, recharge: 5 } }), 'p')!
                    .label,
                'en'
            )
        ).toBe('3/3 · ⟳ 5–6');
        expect(poolUsage(casterWith([], {}), 'p')).toBeUndefined();
        expect(poolUsage(casterWith([], {}), undefined)).toBeUndefined();
    });

    it('grantLabel: легендарний і безпуловий грант', () => {
        const c = casterWith(
            [
                { ...innate, legendaryOnly: true },
                { spellId: 'fog', label: 'Дар' },
            ],
            { p: { max: 2 } }
        );

        expect(textOf(grantLabel(c, grantsFor(c, 'fog'))!)).toBe(
            'Туман: Лише легендарна / лігво · 2/2 за відпочинок · Дар: За бажанням'
        );
        expect(grantLabel(c, grantsFor(c, 'none'))).toBeUndefined();
    });
});

describe('sourceOptions / castLevelOptions', () => {
    it('слоти плюс гранти; вичерпаний пул вимкнений', () => {
        const full = casterWith([innate], { p: { max: 2 } });

        expect(
            rendered(sourceOptions(full, [innate], [{ key: '1', label: 'I' }]))
        ).toEqual([
            { value: 'slot:1', label: 'Слот I', disabled: false },
            { value: 'grant:fog-1', label: 'Туман · 2/2', disabled: false },
        ]);
        expect(
            sourceOptions(
                casterWith([innate], { p: { max: 0 } }),
                [innate],
                []
            )[0].disabled
        ).toBe(true);
        expect(
            rendered(sourceOptions(full, [{ spellId: 'fog' }], []))[0]
        ).toEqual({
            value: 'grant:fog',
            label: 'Безкоштовний каст · без ліміту',
            disabled: false,
        });
        expect(sourceOptions(full, [], [{ key: '1', label: 'I' }])).toEqual([]);
    });

    it('апкаст: вартість росте, нестача заряду вимикає рівень, без пулу — безліміт', () => {
        const opts = castLevelOptions(
            casterWith([innate], { p: { max: 2 } }),
            innate
        );

        expect(rendered(opts)).toEqual([
            { value: 1, label: 'Коло 1', disabled: false },
            { value: 2, label: 'Коло 2 · зарядів: 2', disabled: false },
            { value: 3, label: 'Коло 3 · зарядів: 3', disabled: true },
        ]);
        expect(
            castLevelOptions(casterWith([innate]), {
                ...innate,
                pool: undefined,
            }).every((o) => !o.disabled)
        ).toBe(true);
        expect(
            castLevelOptions(null, { ...innate, upcast: undefined })
        ).toEqual([]);
        expect(castLevelOptions(null, undefined)).toEqual([]);
    });
});

describe('costBlocked', () => {
    const base = {
        spell: { cost: 'action' },
        definitionCost: 'action',
        grants: [],
        grant: undefined,
        free: false,
        bypassCost: false,
        special: false,
        isDM: false,
        isMyTurn: true,
        reactionBlocked: false,
        rules: DEFAULT_RULES,
    };

    it('free і без кастера — не блокує', () => {
        expect(costBlocked({ ...base, caster: null })).toBe(false);
        expect(
            costBlocked({
                ...base,
                caster: casterWith([]),
                free: true,
                isMyTurn: false,
            })
        ).toBe(false);
    });

    it('не мій хід блокує гравця, але не DM і не реакцію', () => {
        const c = casterWith([]);

        expect(costBlocked({ ...base, caster: c, isMyTurn: false })).toBe(true);
        expect(
            costBlocked({ ...base, caster: c, isMyTurn: false, isDM: true })
        ).toBe(false);
        expect(
            costBlocked({
                ...base,
                caster: c,
                isMyTurn: false,
                spell: { cost: 'reaction' },
                definitionCost: 'reaction',
            })
        ).toBe(false);
        expect(
            costBlocked({
                ...base,
                caster: c,
                spell: { cost: 'reaction' },
                definitionCost: 'reaction',
                reactionBlocked: true,
            })
        ).toBe(true);
    });

    it("грант: обов'язковий вибір, legendaryOnly, порожній пул", () => {
        const c = casterWith([innate], { p: { max: 0 } });

        expect(costBlocked({ ...base, caster: c, grants: [innate] })).toBe(
            true
        );
        expect(
            costBlocked({ ...base, caster: c, grants: [innate], slotKey: '1' })
        ).toBe(false);
        expect(
            costBlocked({ ...base, caster: c, grants: [innate], grant: innate })
        ).toBe(true);
        expect(
            costBlocked({
                ...base,
                caster: casterWith([]),
                grants: [{ ...innate, pool: undefined, legendaryOnly: true }],
                grant: { ...innate, pool: undefined, legendaryOnly: true },
            })
        ).toBe(true);
    });

    it('використана дія блокує, bypassCost — ні', () => {
        const c = casterWith([]);

        const used = {
            ...c,
            actionFlags: { ...c.actionFlags, hasUsedAction: true },
        };

        expect(costBlocked({ ...base, caster: used })).toBe(true);
        expect(costBlocked({ ...base, caster: used, bypassCost: true })).toBe(
            false
        );
    });
});

import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { mechanicAbilities } from '@/lib/utils/abilities/build/mechanics';
import {
    CustomMechanicSchema,
    MAX_MECHANICS,
    ownMechanics,
} from '@/lib/utils/rules/mechanics/custom-mechanics';
import { READY_MECHANICS } from '@/lib/utils/rules/mechanics/ready/catalog';
import {
    isModified,
    seedReadyMechanics,
} from '@/lib/utils/rules/mechanics/ready/seed';
import { mergeRules, parseRules } from '@/lib/utils/rules/schema';
import type { SystemMeta } from '@/lib/utils/rules/systems/meta';
import { metaOf } from '@/lib/utils/rules/systems/meta';

const withReady = (key: string): SystemMeta => ({
    ...(metaOf(key) as SystemMeta),
    preset: {
        ...(metaOf(key)?.preset ?? { base: 'd20', modules: [] }),
        mechanics: ['counterBlow'],
    },
});

const HOMM = withReady('homm');

const seed = (stored: unknown, meta: SystemMeta = HOMM) =>
    seedReadyMechanics(stored, parseRules(stored), meta).customMechanics;

const homm = (over: Record<string, unknown> = {}) => ({
    system: { key: 'homm' },
    ...over,
});

const own = (n: number) => ({
    id: `own-${n}`,
    name: `Own ${n}`,
    ready: undefined,
    enabled: true,
    appliesTo: 'all',
    ability: {
        id: 'note',
        name: 'note',
        trigger: { event: 'turnStart' },
        effects: [{ kind: 'note', text: 'x' }],
    },
});

const counterBlow = () => READY_MECHANICS.counterBlow.build(parseRules(homm()));

/** What the homm preset adds next to counterBlow: the mechanics of its courage scale */
const courage = () => {
    const rules = parseRules(homm());

    return [
        READY_MECHANICS.courage.build(rules),
        READY_MECHANICS.panic.build(rules),
    ];
};

/** The attacks of opportunity the preset gives next to them */
const freeStrike = () => READY_MECHANICS.opportunity.build(parseRules(homm()));

const SEEDED = ['counterBlow', 'courage', 'panic', 'opportunity'];

const ON = [{ ready: 'courage' }, { ready: 'panic' }].map((m) => ({
    ...m,
    enabled: true,
}));

const REST = [...ON, { ready: 'opportunity', enabled: true }];

describe('counterBlow', () => {
    it('answers an attack on the owner with its reaction, without a pause', () => {
        expect(counterBlow()).toMatchObject({
            id: 'counter-blow',
            ready: 'counterBlow',
            name: '',
            enabled: true,
            appliesTo: 'all',
            ability: {
                trigger: { event: 'attack', phase: 'after', role: 'target' },
                rolls: 'auto',
                effects: [{ kind: 'strikeBack', usesReaction: true }],
            },
        });
    });

    it('is named by its translation until the DM names it', () => {
        const rules = { customMechanics: { list: [counterBlow()] } };

        const [ability] = mechanicAbilities(rules, 'heroes');

        const label = { message: 'rules.readyMechanics.counterBlow.name' };

        expect(ability.label).toEqual(label);
        expect(ability.source.label).toEqual(label);
        expect(ability.name).toBe('counterBlow');

        const [renamed] = mechanicAbilities(
            {
                customMechanics: {
                    list: [{ ...counterBlow(), name: 'Riposte' }],
                },
            },
            'heroes'
        );

        expect(renamed.name).toBe('Riposte');
        expect(renamed.label).toBeUndefined();
    });

    it('is the only kind of mechanic that may have no name', () => {
        expect(CustomMechanicSchema.safeParse(counterBlow()).success).toBe(
            true
        );
        expect(
            CustomMechanicSchema.safeParse({ ...own(1), name: '' }).success
        ).toBe(false);
    });
});

describe('seedReadyMechanics', () => {
    it('adds the mechanic of the preset, switched on', () => {
        const { list, seeded } = seed(homm());

        expect(list).toEqual(
            expect.arrayContaining([counterBlow(), ...courage(), freeStrike()])
        );
        expect(list).toHaveLength(SEEDED.length);
        expect([...(seeded ?? [])].sort()).toEqual([...SEEDED].sort());
    });

    it('keeps it off when the old switch was off', () => {
        const { list } = seed(homm({ actions: { retaliation: false } }));

        expect(list).toMatchObject([
            { ready: 'counterBlow', enabled: false },
            ...REST,
        ]);
    });

    it('adds nothing where neither the preset nor the list turns it on', () => {
        for (const key of ['dnd5e', 'wfrp']) {
            const stored = { system: { key } };

            const rules = parseRules(stored);

            expect(seedReadyMechanics(stored, rules)).toBe(rules);
        }
    });

    it('adds it where the stored module list has the module', () => {
        const stored = { system: { key: 'dnd5e', modules: ['retaliation'] } };

        expect(seed(stored, metaOf('dnd5e') as SystemMeta).list).toHaveLength(
            1
        );
    });

    it('adds nothing where the DM had removed the module of the preset', () => {
        const stored = { system: { key: 'homm', modules: ['lair'] } };

        expect(seed(stored).list).toEqual([]);
    });

    it('does not repeat itself, also after a save and a reload', () => {
        const stored = homm();

        const once = seedReadyMechanics(stored, parseRules(stored), HOMM);

        expect(seedReadyMechanics(stored, once, HOMM)).toBe(once);

        const saved = homm({ customMechanics: once.customMechanics });

        expect(parseRules(saved).customMechanics).toEqual(once.customMechanics);
        expect(seed(saved).list).toHaveLength(SEEDED.length);
    });

    it('does not bring back a deleted mechanic', () => {
        const stored = homm({
            customMechanics: { list: [], seeded: SEEDED },
        });

        expect(seed(stored).list).toEqual([]);
    });

    it('switches on a stored copy left off while the module answered', () => {
        const stored = homm({
            customMechanics: {
                list: [
                    { ...counterBlow(), enabled: false, appliesTo: 'heroes' },
                ],
            },
        });

        const { list, seeded } = seed(stored);

        expect(list).toMatchObject([
            { enabled: true, appliesTo: 'heroes' },
            ...REST,
        ]);
        expect(seeded).toEqual(SEEDED);
    });

    it('leaves a stored copy as it is when the old switch was off', () => {
        for (const enabled of [true, false]) {
            const stored = homm({
                actions: { retaliation: false },
                customMechanics: { list: [{ ...counterBlow(), enabled }] },
            });

            expect(seed(stored).list).toMatchObject([{ enabled }, ...REST]);
        }
    });

    it('marks, without adding, where the DM had removed the module', () => {
        const stored = homm({ system: { key: 'homm', modules: [] } });

        expect(seed(stored)).toEqual({ list: [], seeded: SEEDED });
    });

    it('leaves the id of an own mechanic alone', () => {
        const stored = homm({
            customMechanics: { list: [{ ...own(1), id: 'counter-blow' }] },
        });

        expect(seed(stored).list.map((m) => m.id)).toEqual([
            'counter-blow',
            'counter-blow-2',
            'courage',
            'panic',
            'opportunity',
        ]);
    });
});

describe('stored section', () => {
    it('reads a list without the new fields as before', () => {
        const section = parseRules({
            system: { key: 'd20' },
            customMechanics: { list: [own(1)] },
        }).customMechanics;

        expect(section).toEqual({ list: [own(1)] });
    });

    it('drops an unknown origin mark, not the mechanic', () => {
        const { list, seeded } = parseRules(
            homm({
                customMechanics: {
                    list: [{ ...own(1), ready: 'gone' }, { id: 'broken' }],
                    seeded: ['gone', ...SEEDED],
                },
            })
        ).customMechanics;

        expect(list).toEqual([own(1)]);
        expect(seeded).toEqual(SEEDED);
    });

    it('keeps one entry per origin mark', () => {
        const { list } = parseRules(
            homm({
                customMechanics: {
                    list: [counterBlow(), { ...counterBlow(), id: 'copy' }],
                },
            })
        ).customMechanics;

        expect(list.map((m) => m.id)).toEqual([
            'counter-blow',
            'courage',
            'panic',
            'opportunity',
        ]);
    });

    it('limits only the own mechanics', () => {
        const full = Array.from({ length: MAX_MECHANICS }, (_, i) => own(i));

        const rules = parseRules(homm());

        const patch = (list: unknown[]) =>
            mergeRules(rules, { customMechanics: { list } });

        expect(patch([...full, counterBlow()]).ok).toBe(true);
        expect(patch([...full, own(99)]).ok).toBe(false);
        expect(
            parseRules(
                homm({
                    customMechanics: {
                        list: [...full, own(99), counterBlow()],
                    },
                })
            ).customMechanics.list
        ).toHaveLength(MAX_MECHANICS + SEEDED.length);
        expect(ownMechanics([own(1), counterBlow()])).toHaveLength(1);
    });
});

describe('isModified', () => {
    const rules = parseRules(homm());

    it('ignores the switch', () => {
        expect(isModified({ ...counterBlow(), enabled: false }, rules)).toBe(
            false
        );
    });

    it('sees a new name, target or ability', () => {
        const base = counterBlow();

        for (const changed of [
            { ...base, name: 'Riposte' },
            { ...base, appliesTo: 'heroes' as const },
            { ...base, ability: { ...base.ability, rolls: 'player' as const } },
        ])
            expect(isModified(changed, rules)).toBe(true);
    });

    it('is false for an own mechanic', () => {
        expect(isModified(CustomMechanicSchema.parse(own(1)), rules)).toBe(
            false
        );
    });
});

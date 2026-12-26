import { describe, expect, it } from 'vitest';

import { systemUiOf } from '@/components/systems/registry';
import { systemServerOf } from '@/lib/server/systems/registry';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import {
    listableModules,
    moduleToggles,
} from '@/lib/utils/rules/systems/catalog';
import { woundsMax } from '@/systems/wfrp/rules/characteristics/derive';
import { keepForeign } from '@/systems/wfrp/rules/characteristics/foreign';
import {
    type Characteristics,
    DEFAULT_CHARACTERISTICS,
    readCharacteristics,
} from '@/systems/wfrp/rules/characteristics/keys';
import { SHEET_SLOT } from '@/systems/wfrp/rules/slots';
import { openTableSlots } from '@/systems/wfrp/rules/tables/open-slots';
import { soulLostGuard } from '@/systems/wfrpcorruption/server/join-guard';

const ROUTES = ['corruption', 'corruption.undo'];

const OPERATIONS = ['corruption.grant', 'corruption.undo'];

const TABLES = ['mutationPhysical', 'mutationMental'] as const;

const OFF = ['-wfrpcorruption'];

const rulesOf = (modules?: string[]) => ({
    ...DEFAULT_RULES,
    system: { key: 'wfrp', modules },
});

const layersOf = (modules?: string[]) => {
    const rules = rulesOf(modules);

    const server = systemServerOf(rules);

    return {
        rules: ruleSystemOf(rules),
        ui: systemUiOf('wfrp', modules),
        routes: Object.keys(server.routes?.character ?? {}),
        operations: Object.keys(server.operations ?? {}),
        settlers: server.ext?.wfrp?.pendingSettlers?.map((s) => s.key),
        guards: server.participant?.joinGuards ?? [],
        tables: [...openTableSlots(rules)],
    };
};

const mutated: Characteristics = {
    ...DEFAULT_CHARACTERISTICS,
    corruption: {
        points: 4,
        mutations: [
            {
                id: 'm',
                at: '2026-01-01T00:00:00.000Z',
                kind: 'physical',
                roll: 1,
                text: 'x',
                effects: [
                    { type: 'characteristic', key: 'ws', amount: -10 },
                    { type: 'move', amount: -1 },
                    { type: 'maxWounds', amount: 2 },
                ],
            },
        ],
    },
};

const sheetOf = (
    characteristics: Characteristics,
    modules?: string[],
    resources: Record<string, unknown> = {}
) => {
    const rules = rulesOf(modules);

    return SHEET_SLOT.read(
        ruleSystemOf(rules).characteristics.sheetBlock({
            characteristics,
            resources,
            rules,
        })
    )!;
};

describe('wfrpcorruption module composition', () => {
    it.each([
        ['no list', undefined],
        ['an empty list', []],
    ])('is on for a campaign with %s', (_, modules) => {
        const on = layersOf(modules);

        expect(on.rules.ext?.corruption).toBe(true);
        expect(on.routes).toEqual(expect.arrayContaining(ROUTES));
        expect(on.operations).toEqual(expect.arrayContaining(OPERATIONS));
        expect(on.settlers).toContain('corruption');
        expect(on.guards).toContain(soulLostGuard);
        expect(on.tables).toEqual(expect.arrayContaining([...TABLES]));
    });

    it('takes its routes, operations, settler, guard, tables and blocks away when switched off', () => {
        const on = layersOf();

        const off = layersOf(OFF);

        const without = (list: readonly string[], gone: readonly string[]) =>
            list.filter((id) => !gone.includes(id));

        expect(off.rules.ext?.corruption).toBeUndefined();
        expect(off.routes).toEqual(without(on.routes, ROUTES));
        expect(off.operations).toEqual(without(on.operations, OPERATIONS));
        expect(off.settlers).toEqual(without(on.settlers ?? [], ['corruption']));
        expect(off.guards).not.toContain(soulLostGuard);
        expect(off.tables).toEqual(without(on.tables, TABLES));
        expect(off.ui.StatsTab).not.toBe(on.ui.StatsTab);
        expect(off.ui.HeroStats).not.toBe(on.ui.HeroStats);
        expect(off.ui.DowntimeTab).toBe(on.ui.DowntimeTab);
    });

    it('is a free switch of wfrp only', () => {
        const ids = (key: string) => moduleToggles({ key }).map((t) => t.id);

        expect(
            moduleToggles({ key: 'wfrp' }).find(
                (t) => t.id === 'wfrpcorruption'
            )
        ).toEqual({
            id: 'wfrpcorruption',
            active: true,
            available: true,
            toggle: 'free',
        });
        expect(ids('dnd5e')).not.toContain('wfrpcorruption');
        expect(listableModules()).toContain('-wfrpcorruption');
    });
});

describe('a mutated hero', () => {
    const ws = (sheet: ReturnType<typeof sheetOf>) =>
        sheet.characteristics.find((c) => c.key === 'ws');

    it('plays with changed characteristics while the module is on', () => {
        const sheet = sheetOf(mutated);

        expect(ws(sheet)).toMatchObject({ value: 20, mod: -10 });
        expect(sheet.move.value).toBe(3);
        expect(sheet.wounds.max).toBe(woundsMax(DEFAULT_CHARACTERISTICS) + 2);
        expect(sheet.corruption?.points).toBe(4);
    });

    it('has the sheet of a clean hero while it is off', () => {
        const sheet = sheetOf(mutated, OFF);

        expect(sheet).toEqual(sheetOf(DEFAULT_CHARACTERISTICS, OFF));
        expect(ws(sheet)).toMatchObject({ value: 30, mod: 0 });
        expect(sheet.move.value).toBe(4);
        expect('corruption' in sheet).toBe(false);
    });

    it('fights with clean speed and wounds while it is off', () => {
        const statsOf = (characteristics: Characteristics, modules?: string[]) => {
            const rules = rulesOf(modules);

            const system = ruleSystemOf(rules);

            return {
                speed: system.combat.baseStats?.(
                    { characteristics } as never,
                    undefined,
                    rules
                ).speed,
                maxHp: system.progression.maxHp({
                    character: { level: 1, constitution: 10 } as never,
                    characteristics,
                    rules,
                })?.total,
            };
        };

        expect(statsOf(mutated)).not.toEqual(statsOf(DEFAULT_CHARACTERISTICS));
        expect(statsOf(mutated, OFF)).toEqual(
            statsOf(DEFAULT_CHARACTERISTICS, OFF)
        );
    });

    it('keeps the stored points and mutations whatever the campaign plays with', () => {
        const read = readCharacteristics({ characteristics: mutated });

        expect(read.corruption).toEqual(mutated.corruption);
        expect(keepForeign(mutated, read).corruption).toEqual(
            mutated.corruption
        );
    });
});

describe('queued corruption points', () => {
    const queue = {
        wfrpPending: {
            corruption: 2,
            ailments: [{ kind: 'festering', op: 'inflict' }],
        },
    };

    it('are shown only while something settles them', () => {
        expect(
            sheetOf(DEFAULT_CHARACTERISTICS, undefined, queue).pending
        ).toEqual(queue.wfrpPending);
        expect(sheetOf(DEFAULT_CHARACTERISTICS, OFF, queue).pending).toEqual({
            ailments: queue.wfrpPending.ailments,
        });
        expect(
            sheetOf(DEFAULT_CHARACTERISTICS, OFF, {
                wfrpPending: { corruption: 2 },
            }).pending
        ).toBeUndefined();
    });
});

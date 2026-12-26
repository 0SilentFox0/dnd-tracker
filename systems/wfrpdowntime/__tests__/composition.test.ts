import { describe, expect, it } from 'vitest';

import { systemUiOf } from '@/components/systems/registry';
import { systemServerOf } from '@/lib/server/systems/registry';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import {
    listableModules,
    moduleToggles,
} from '@/lib/utils/rules/systems/catalog';
import { keepForeign } from '@/systems/wfrp/rules/characteristics/foreign';
import {
    DEFAULT_CHARACTERISTICS,
    readCharacteristics,
} from '@/systems/wfrp/rules/characteristics/keys';

const ROUTES = ['downtime.period', 'downtime.period-undo'];

const OPERATIONS = ['downtime.set', 'downtime.period', 'downtime.period.undo'];

const layersOf = (modules?: string[]) => {
    const rules = { ...DEFAULT_RULES, system: { key: 'wfrp', modules } };

    const server = systemServerOf(rules);

    return {
        rules: ruleSystemOf(rules),
        ui: systemUiOf('wfrp', modules),
        character: Object.keys(server.routes?.character ?? {}),
        campaign: Object.keys(server.routes?.campaign ?? {}),
        operations: Object.keys(server.operations ?? {}),
        settlers: server.ext?.wfrp?.pendingSettlers?.map((s) => s.key),
    };
};

describe('wfrpdowntime module composition', () => {
    it.each([
        ['no list', undefined],
        ['an empty list', []],
    ])('is on for a campaign with %s', (_, modules) => {
        const on = layersOf(modules);

        expect(on.rules.ext?.downtime).toBe(true);
        expect(on.rules.ext?.wfrp?.purchaseDiscount).toBeDefined();
        expect(on.ui.DowntimeTab).toBeDefined();
        expect(on.ui.DowntimePeriodPanel).toBeDefined();
        expect(on.character).toContain('downtime');
        expect(on.campaign).toEqual(expect.arrayContaining(ROUTES));
        expect(on.operations).toEqual(expect.arrayContaining(OPERATIONS));
        expect(on.settlers).toContain('ailments');
    });

    it('takes its tab, panel, routes, operations and settler away when switched off', () => {
        const on = layersOf();

        const off = layersOf(['-wfrpdowntime']);

        const without = (list: string[], gone: string[]) =>
            list.filter((id) => !gone.includes(id));

        expect(off.rules.ext?.downtime).toBeUndefined();
        expect(off.rules.ext?.wfrp?.purchaseDiscount).toBeUndefined();
        expect(off.ui.DowntimeTab).toBeUndefined();
        expect(off.ui.DowntimePeriodPanel).toBeUndefined();
        expect(off.character).toEqual(without(on.character, ['downtime']));
        expect(off.campaign).toEqual(without(on.campaign, ROUTES));
        expect(off.operations).toEqual(without(on.operations, OPERATIONS));
        expect(off.settlers).toEqual(
            on.settlers?.filter((key) => key !== 'ailments')
        );
    });

    it('is a free switch of wfrp only', () => {
        const ids = (key: string) => moduleToggles({ key }).map((t) => t.id);

        expect(
            moduleToggles({ key: 'wfrp' }).find((t) => t.id === 'wfrpdowntime')
        ).toEqual({
            id: 'wfrpdowntime',
            active: true,
            available: true,
            toggle: 'free',
        });
        expect(ids('dnd5e')).not.toContain('wfrpdowntime');
        expect(listableModules()).toContain('-wfrpdowntime');
    });

    it('its sheet state is read and kept whatever the campaign plays with', () => {
        const downtime = {
            ailments: [{ id: 'a', kind: 'disease', label: 'Pox', daysLeft: 3 }],
        };

        const stored = { ...DEFAULT_CHARACTERISTICS, downtime };

        const read = readCharacteristics({ characteristics: stored });

        expect(read.downtime?.ailments).toHaveLength(1);
        expect(keepForeign(stored, read).downtime).toEqual(read.downtime);
    });
});

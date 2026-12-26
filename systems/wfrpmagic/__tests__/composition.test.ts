import { describe, expect, it } from 'vitest';

import { systemUiOf } from '@/components/systems/registry';
import { getBattleOperation } from '@/lib/server/battles/operations/operations';
import { systemServerOf } from '@/lib/server/systems/registry';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import {
    listableModules,
    missingFixed,
    moduleToggles,
} from '@/lib/utils/rules/systems/catalog';
import { validateComposition } from '@/lib/utils/rules/systems/composition/compose';
import { tuneWfrpReload } from '@/systems/wfrp/rules/combat/weapons/flaws';
import { WFRP_POOLS } from '@/systems/wfrp/rules/resource-pools';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { conditionShock } from '@/systems/wfrpmagic/rules/channel/lose-channelled';

const ROUTES = ['channel', 'dispel', 'malignant', 'sustain-zone'];

const OFF = ['-wfrpmagic'];

const rulesOf = (modules?: string[]) => ({
    ...WFRP_RULES,
    system: { key: 'wfrp', modules },
});

const layersOf = (modules?: string[]) => {
    const rules = rulesOf(modules);

    return {
        rules: ruleSystemOf(rules),
        ui: systemUiOf('wfrp', modules),
        server: systemServerOf(rules),
    };
};

describe('wfrpmagic module composition', () => {
    it.each([
        ['no list', undefined],
        ['an empty list', []],
    ])('is on for a campaign with %s', (_, modules) => {
        const { rules, ui, server } = layersOf(modules);

        expect(rules.spells).toBe(true);
        expect(rules.magic.tested).toBeDefined();
        expect(rules.magic.spellPower).toBeDefined();
        expect(rules.ext?.wfrp?.combat?.conditionGained).toContain(
            conditionShock
        );
        expect(ui.MagicTab).toBeDefined();
        expect(ui.SpellMagicFields).toBeDefined();
        expect(ui.battle?.CastTest).toBeDefined();
        expect(ui.battle?.ChannelDialog).toBeDefined();
        expect(Object.keys(server.battle ?? {})).toEqual(
            expect.arrayContaining(ROUTES)
        );
        expect(server.ext?.wfrp?.purchaseKinds).toHaveProperty('spell');
        expect(server.participant?.learnedSpells).toHaveLength(1);
        expect(server.guardKnownSpells).toBeDefined();
        expect(server.utilityCast).toBeDefined();
    });

    it('takes its tab, fields, actions, purchase and guards away without it', () => {
        const on = layersOf();

        const { rules, ui, server } = layersOf(OFF);

        expect(rules.spells).toBeFalsy();
        expect(rules.magic.tested).toBeUndefined();
        expect(rules.magic.spellPower).toBeUndefined();
        expect(rules.magic.upcast.steps(1, 5)).toBe(0);
        expect(rules.ext?.wfrp?.combat?.conditionGained ?? []).not.toContain(
            conditionShock
        );
        expect(ui.MagicTab).toBeUndefined();
        expect(ui.SpellMagicFields).toBeUndefined();
        expect(ui.battle?.CastTest).toBeUndefined();
        expect(ui.battle?.ChannelDialog).toBeUndefined();
        expect(ui.battle?.heroPanels).toHaveLength(
            on.ui.battle!.heroPanels!.length - 2
        );
        expect(Object.keys(server.battle ?? {})).toEqual(
            Object.keys(on.server.battle ?? {}).filter(
                (key) => !ROUTES.includes(key)
            )
        );
        expect(server.ext?.wfrp?.purchaseKinds ?? {}).not.toHaveProperty(
            'spell'
        );
        expect(server.participant?.learnedSpells ?? []).toEqual([]);
        expect(server.guardKnownSpells).toBeUndefined();
        expect(server.utilityCast).toBeUndefined();
    });

    it('leaves the ammo and the resource pools to the base', () => {
        const { rules } = layersOf(OFF);

        expect(rules.resources?.pools).toBe(WFRP_POOLS);
        expect(rules.combat.tuneAttacks).toBe(tuneWfrpReload);
    });

    it.each([
        ['channel', 'wfrpErrors.battleChannelUnsupported'],
        ['sustain-zone', 'wfrpErrors.battleChannelUnsupported'],
        ['dispel', 'wfrpErrors.magicUnsupported'],
        ['malignant', 'wfrpErrors.magicUnsupported'],
    ])('%s is refused in a battle without the module', async (key, text) => {
        const def = await getBattleOperation(key, { id: 'c', battleId: 'b' });

        for (const rules of [rulesOf(OFF), DEFAULT_RULES])
            await expect(
                def.mutate({ meta: { rules } } as never, {} as never)
            ).rejects.toThrow(text);
    });

    it('is no switch: nobody is offered it, a stored negation is reported and still reads', () => {
        const stored = { key: 'wfrp', modules: OFF };

        expect(moduleToggles({ key: 'wfrp' }).map((t) => t.id)).not.toContain(
            'wfrpmagic'
        );
        expect(listableModules()).not.toContain('-wfrpmagic');
        expect(missingFixed(stored)).toEqual([
            { code: 'missingRequires', module: 'wfrp', detail: 'wfrpmagic' },
        ]);
        expect(validateComposition(stored)).toEqual([]);
    });
});

import { describe, expect, it } from 'vitest';

import { SYSTEM_UI, systemUiOf } from '../registry';

import { RULE_SYSTEM_REGISTRY } from '@/lib/utils/rules/systems';
import { statColumnsOf } from '@/lib/utils/rules/systems/stats';

describe('system ui registry', () => {
    it('has the four keys, d20 presets share the d20 ui', () => {
        expect(Object.keys(SYSTEM_UI).sort()).toEqual([
            'd20',
            'dnd5e',
            'homm',
            'wfrp',
        ]);

        const {
            rulesSections: hommSections,
            rulesItems: hommItems,
            forms: hommForms,
            sheet: hommSheet,
            battle: hommBattle,
            dmPages: hommPages,
            fx: hommFx,
            itemGroups: hommArtifactSets,
            races: hommRaces,
            ...hommRest
        } = systemUiOf('homm');

        const {
            rulesSections: dndSections,
            rulesItems: dndItems,
            forms: dndForms,
            sheet: dndSheet,
            battle: dndBattle,
            dmPages: dndPages,
            fx: dndFx,
            races: dndRaces,
            ...dndRest
        } = systemUiOf('dnd5e');

        expect(hommRest).toEqual(dndRest);
        expect(hommRaces?.useSkillCount).toBeDefined();
        expect(dndRaces?.useSkillCount).toBeDefined();
        expect(hommArtifactSets).toBeDefined();
        expect(hommFx?.dice).toHaveLength(1);
        expect(dndFx).toBeUndefined();
        expect(Object.keys(dndPages ?? {})).toEqual(['classes', 'backgrounds']);
        expect(Object.keys(hommPages ?? {})).toEqual(
            expect.arrayContaining(['classes', 'skills', 'artifact-sets'])
        );
        expect(hommBattle.turnStart).toBeDefined();
        expect(dndBattle.turnStart).toBeUndefined();
        expect(hommBattle.badges?.map((b) => b.name)).toEqual([
            'DeathSaveBadge',
            'MoraleBadge',
        ]);
        expect(dndBattle.badges?.map((b) => b.name)).toEqual([
            'DeathSaveBadge',
        ]);
        expect(hommBattle.dialogs).toHaveLength(4);
        expect(dndBattle.dialogs).toHaveLength(3);
        expect([
            hommForms?.fields?.length,
            hommSheet?.combatRows?.length,
            dndForms,
            dndSheet?.combatRows,
        ]).toEqual([1, 1, undefined, undefined]);
        expect(hommSheet?.stateRows).toEqual(dndSheet?.stateRows);
        expect(dndSheet?.stateRows).toHaveLength(1);
        expect(hommSections).toMatchObject(dndSections ?? {});
        expect(Object.keys(hommSections ?? {})).toEqual(
            expect.arrayContaining(['morale', 'heroScaling'])
        );
        expect(Object.keys(dndItems ?? {})).toEqual([
            'outOfCombat.inspiration',
            'actions.opportunityAttacks',
        ]);
        expect(Object.keys(hommItems ?? {})).toEqual([
            'outOfCombat.inspiration',
            'actions.opportunityAttacks',
            'actions.retaliation',
        ]);
        expect(systemUiOf('wfrp')).not.toBe(systemUiOf('homm'));
    });

    it('wfrp hides progression, d20 does not', () => {
        expect(systemUiOf('wfrp').hideProgression).toBe(true);
        expect(systemUiOf('homm').hideProgression).toBe(false);
    });

    it('wfrp has its own magic tab, d20 uses the shared one', () => {
        expect(systemUiOf('wfrp').MagicTab).toBeTypeOf('function');
        expect(systemUiOf('dnd5e').MagicTab).toBeUndefined();
    });

    it('only wfrp has an advancement tab', () => {
        expect(systemUiOf('wfrp').AdvancementTab).toBeTypeOf('function');
        expect(systemUiOf('dnd5e').AdvancementTab).toBeUndefined();
        expect(systemUiOf('homm').AdvancementTab).toBeUndefined();
    });

    it('only wfrp has the downtime tab and the period panel', () => {
        expect(systemUiOf('wfrp').DowntimeTab).toBeDefined();
        expect(systemUiOf('wfrp').DowntimePeriodPanel).toBeDefined();

        for (const key of ['homm', 'dnd5e'] as const) {
            expect(systemUiOf(key).DowntimeTab).toBeUndefined();
            expect(systemUiOf(key).DowntimePeriodPanel).toBeUndefined();
        }
    });

    it('only wfrp has battle slots and the spell magic editor', () => {
        const wfrpOnly = [
            'CastExtension',
            'CastTest',
            'ChannelDialog',
            'ChannelLabel',
            'ConditionTestPanel',
            'ConditionsDialog',
            'RollBody',
            'RollTitle',
        ];

        const generic = ['dialogs', 'heroPanels', 'notices'];

        expect(
            Object.keys(systemUiOf('wfrp').battle)
                .filter((k) => !generic.includes(k))
                .sort()
        ).toEqual(wfrpOnly);
        expect(systemUiOf('wfrp').SpellMagicFields).toBeDefined();

        for (const key of ['homm', 'dnd5e'] as const) {
            const keys = Object.keys(systemUiOf(key).battle);

            expect(keys.filter((k) => wfrpOnly.includes(k))).toEqual([]);
            expect(systemUiOf(key).SpellMagicFields).toBeUndefined();
        }
    });

    it('the legendary tile and the unit panel belong to the d20 base', () => {
        for (const key of ['homm', 'dnd5e'] as const) {
            const { battle, unitPanels } = systemUiOf(key);

            expect(battle.participantTools?.map((t) => t.id)).toContain(
                'pLegendary'
            );
            expect(unitPanels).toHaveLength(1);
        }

        expect(systemUiOf('wfrp').battle.participantTools).toBeUndefined();
        expect(systemUiOf('wfrp').unitPanels).toBeUndefined();
    });

    it('sheet flags: d20 keeps spells/items/rest kinds/d20 stats, wfrp keeps only spells', () => {
        for (const key of ['homm', 'dnd5e'] as const) {
            const sys = RULE_SYSTEM_REGISTRY[key];

            expect([
                sys.spells,
                sys.items,
                statColumnsOf(sys).has('armorClass'),
                !!sys.rest.kinds?.length,
            ]).toEqual([true, true, true, true]);
        }

        const wfrp = RULE_SYSTEM_REGISTRY.wfrp;

        expect([
            wfrp.spells,
            wfrp.items,
            statColumnsOf(wfrp).has('armorClass'),
            !!wfrp.rest.kinds?.length,
        ]).toEqual([true, false, false, false]);
    });
});

describe('systemUiOf unknown key', () => {
    it('throws instead of returning undefined', () => {
        expect(() => systemUiOf('nope')).toThrow('Unknown rule system: nope');
    });
});

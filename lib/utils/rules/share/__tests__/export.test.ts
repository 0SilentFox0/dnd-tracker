import { describe, expect, it } from 'vitest';

import {
    change,
    condition,
    floor,
    mechanic,
    packOf,
    rulesWith,
    scale,
    SPELL_ID,
    UNIT_ID,
} from './kit';

import { READY_MECHANICS } from '@/lib/utils/rules/mechanics/ready/catalog';
import { parseRules } from '@/lib/utils/rules/schema';
import { buildPack } from '@/lib/utils/rules/share/export';
import { planImport } from '@/lib/utils/rules/share/plan';

const names = new Map([
    [UNIT_ID, { kind: 'units' as const, name: 'Wolf' }],
    [SPELL_ID, { kind: 'spells' as const, name: 'Web' }],
]);

const build = (
    rules: ReturnType<typeof rulesWith>,
    mechanics: string[],
    scales: string[] = []
) => buildPack(rules, { mechanics, scales }, names, String);

describe('buildPack', () => {
    it('writes the rows a mechanic names as refs with their names', () => {
        const rules = rulesWith({
            mechanics: [
                mechanic('a', [{ kind: 'summon', unitId: UNIT_ID }]),
                mechanic('b', [{ kind: 'cleanse', spellIds: [SPELL_ID] }]),
            ],
        });

        const { pack, skipped } = build(rules, ['a', 'b']);

        const json = JSON.stringify(pack);

        expect(skipped).toEqual([]);
        expect(json).not.toContain(UNIT_ID);
        expect(json).not.toContain(SPELL_ID);
        expect(pack.refs?.map((r) => r.name)).toEqual(['Wolf', 'Web']);
        expect(pack.mechanics[0]).toMatchObject({
            ability: { effects: [{ unitId: pack.refs?.[0].id }] },
        });
    });

    it('leaves out an entry naming a row it has no name for', () => {
        const unknown = `c${'x'.repeat(24)}`;

        const rules = rulesWith({
            mechanics: [
                mechanic('a', [{ kind: 'summon', unitId: unknown }]),
                mechanic('b', [{ kind: 'note', text: 'x' }]),
            ],
        });

        const { pack, skipped } = build(rules, ['a', 'b']);

        expect(skipped).toEqual([
            { name: 'Mechanic a', problem: { code: 'foreignId' } },
        ]);
        expect(pack.mechanics).toHaveLength(1);
        expect(pack.refs).toBeUndefined();
        expect(JSON.stringify(pack)).not.toContain(unknown);
    });

    it('drops an icon of the campaign storage and keeps a built-in one', () => {
        const rules = rulesWith({
            mechanics: [
                mechanic('a', [{ kind: 'note', text: 'x' }]),
                mechanic('b', [{ kind: 'note', text: 'x' }]),
            ],
        });

        const [a, b] = rules.customMechanics.list;

        a.ability.icon = `https://x.supabase.co/storage/v1/object/public/icons/campaigns/c${'i'.repeat(24)}/a.webp`;
        b.ability.icon = 'ui:flame';

        const { pack, iconsDropped } = build(rules, ['a', 'b']);

        expect(iconsDropped).toEqual(['Mechanic a']);
        expect(JSON.stringify(pack)).not.toContain('supabase');
        expect(JSON.stringify(pack)).toContain('ui:flame');
    });

    it('takes the scales and conditions a mechanic reaches', () => {
        const rules = rulesWith({
            mechanics: [
                mechanic('a', [change('fear')]),
                mechanic('other', [{ kind: 'note', text: 'x' }]),
            ],
            scales: [
                scale('fear', {
                    visibleTo: 'dm',
                    thresholds: [
                        {
                            id: 't',
                            name: 'High',
                            when: 'atLeast',
                            value: 3,
                            effects: [floor('rage')],
                        },
                    ],
                }),
                scale('rage'),
                scale('unused'),
            ],
            conditions: [condition('tired'), condition('unused')],
        });

        rules.customMechanics.list[0].ability.effects.push({
            kind: 'applyCondition',
            condition: 'custom:tired',
        } as never);

        const { pack, hidden } = build(rules, ['a']);

        expect(pack.scales.map((s) => (s as { id: string }).id)).toEqual([
            'fear',
            'rage',
        ]);
        expect(pack.conditions).toHaveLength(1);
        expect(pack.mechanics).toHaveLength(1);
        expect(hidden).toEqual(['Scale fear']);
    });

    it('takes a scale picked alone', () => {
        const rules = rulesWith({ scales: [scale('fear')] });

        expect(build(rules, [], ['fear']).pack.scales).toHaveLength(1);
    });
});

describe('buildPack of ready entries', () => {
    it('leaves an unnamed one unnamed, so each reader translates it', () => {
        const ready = READY_MECHANICS.counterBlow.build(rulesWith());

        const rules = rulesWith({ mechanics: [ready] });

        const [sent] = build(rules, [ready.id], []).pack.mechanics;

        expect(sent).toMatchObject({ name: '', ready: 'counterBlow' });

        const plan = planImport(packOf(rules), rulesWith(), new Map(), {});

        expect(plan.patch?.customMechanics?.list).toEqual([
            expect.objectContaining({ name: '', ready: 'counterBlow' }),
        ]);
    });
});

describe('buildPack: conditions the base does not have', () => {
    it('names the condition a mechanic leaves without', () => {
        const wfrp = parseRules({ system: { key: 'wfrp' } });

        const rules = rulesWith(
            {
                mechanics: [
                    mechanic('a', [
                        {
                            kind: 'applyCondition',
                            condition: 'custom:tired',
                            duration: { rounds: 1 },
                        },
                    ]),
                ],
                conditions: [condition('tired')],
            },
            wfrp
        );

        const { pack, skipped } = build(rules, ['a']);

        expect(pack.conditions).toEqual([]);
        expect(skipped).toEqual([
            {
                name: 'Condition tired',
                problem: {
                    code: 'conditionOutside',
                    names: ['Condition tired'],
                },
            },
        ]);
    });
});

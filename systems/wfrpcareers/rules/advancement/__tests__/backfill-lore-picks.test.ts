import { describe, expect, it } from 'vitest';

import { planLorePicks } from '@/scripts/templates/systems/wfrp/archive/backfill-lore-picks-plan';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';

const feat = (spellLists: string[], xp: string | undefined = 'arcane') => ({
    abilities: [
        {
            id: 'a1',
            trigger: { event: 'passive' },
            effects: [
                {
                    kind: 'wfrpSpellPick',
                    spellLists,
                    count: 1,
                    ...(xp ? { xp } : {}),
                },
            ],
        },
    ],
});

const feats = new Map([
    ['lore-casting-embers', feat(['School of Embers'])],
    ['wild-spark', feat(['Thornwitchery'], 'witch')],
]);

const spells = [
    { id: 'e1', lists: ['School of Embers'] },
    { id: 'e2', lists: ['School of Embers'] },
    { id: 't1', lists: ['Thornwitchery'] },
];

const hero = (talents: Record<string, number>, knownSpells: unknown) => ({
    id: 'h',
    campaignId: 'camp',
    characteristics: { ...DEFAULT_CHARACTERISTICS, talents },
    knownSpells,
});

const run = (rows: ReturnType<typeof hero>[]) =>
    planLorePicks(
        rows,
        () => feats,
        () => spells
    );

describe('backfill lore picks', () => {
    it('appends the whole list of an Arcane pick and keeps what was known', () => {
        const [plan] = run([hero({ 'lore-casting-embers': 1 }, ['manual'])]);

        expect(plan).toMatchObject({
            action: 'write',
            before: ['manual'],
            after: ['manual', 'e1', 'e2'],
        });
    });

    it('is idempotent: a second pass over the written result changes nothing', () => {
        const [first] = run([hero({ 'lore-casting-embers': 1 }, [])]);

        const [second] = run([hero({ 'lore-casting-embers': 1 }, first.after)]);

        expect(second.action).toBe('current');
        expect(second.after).toEqual(first.after);
    });

    it('ignores heroes without an Arcane pick and non-arcane picks', () => {
        const plans = run([
            hero({}, []),
            hero({ 'wild-spark': 1 }, []),
        ]);

        expect(plans.map((p) => p.action)).toEqual(['current', 'current']);
    });

    it('never removes a known spell', () => {
        const [plan] = run([
            hero({ 'lore-casting-embers': 1 }, ['e1', 'gone-forever']),
        ]);

        expect(plan.after).toEqual(['e1', 'gone-forever', 'e2']);
    });
});

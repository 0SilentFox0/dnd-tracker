import { describe, expect, it } from 'vitest';

import enCore from '@/messages/en/abilityRegistry.json';
import enOwn from '@/messages/en/wfrpRegistry.json';
import ukCore from '@/messages/uk/abilityRegistry.json';
import ukOwn from '@/messages/uk/wfrpRegistry.json';

describe('wfrp names of the editor stats', () => {
    it.each([
        ['uk', ukOwn],
        ['en', enOwn],
    ])('replaces AC and HP (%s)', (_locale, own) => {
        const stats = own.stats as Record<string, string>;

        expect(stats.armor).toBeDefined();
        expect(stats.maxHp).toBeDefined();
        expect(`${stats.armor} ${stats.maxHp}`).not.toMatch(/\b(AC|HP)\b/);
    });

    // long sentences of effect summaries are not repeated for one word
    const LEFT = [
        'summary.effects.applyCondition',
        'summary.effects.heal',
        'summary.effects.maxHpReduce',
        'summary.effects.cleanseReductions',
        'summary.flags.thorns',
        'summary.flags.banishSummons',
        'summary.spellOnly',
        'effects.applyCondition.fields.breakable',
    ];

    const flat = (tree: object, path = ''): [string, string][] =>
        Object.entries(tree).flatMap(([key, value]) =>
            typeof value === 'string'
                ? [[`${path}${key}`, value] as [string, string]]
                : flat(value as object, `${path}${key}.`)
        );

    it.each([
        ['uk', ukCore, ukOwn],
        ['en', enCore, enOwn],
    ])('leaves no AC or HP in the editor (%s)', (_locale, core, own) => {
        const merged = new Map([...flat(core), ...flat(own)]);

        const left = [...merged]
            .filter(([, text]) => /\b(AC|HP)\b|КЗ/.test(text))
            .map(([key]) => key)
            .filter((key) => !LEFT.some((prefix) => key.startsWith(prefix)));

        expect(left).toEqual([]);
    });
});

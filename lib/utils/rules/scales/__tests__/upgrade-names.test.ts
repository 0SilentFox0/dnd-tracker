import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { AbilitiesSchema } from '@/lib/utils/abilities/schema/ability';
import { isRecord } from '@/lib/utils/common/records/is-record';
import { takeoverOf } from '@/lib/utils/rules/scales/ready/takeover';
import { upgradeScaleNames } from '@/lib/utils/rules/scales/ready/upgrade-names';

const NAMES = takeoverOf('courage')!.names;

const upgrade = <T>(node: T) => upgradeScaleNames(node, NAMES, 'courage');

const DIR = join(process.cwd(), 'data/templates/heroes-homm');

const FILES = readdirSync(DIR).filter((f) => f.endsWith('.json'));

const read = (file: string): unknown =>
    JSON.parse(readFileSync(join(DIR, file), 'utf8'));

const LEFT =
    /"(?:stat|kind|event|flag)":"(?:morale|changeMorale|moraleCheck|minMorale|noNegativeMorale|ignoreMorale|moraleChance)"|"formula":"[^"]*\bmorale\b/;

function abilityLists(node: unknown): unknown[] {
    if (Array.isArray(node)) return node.flatMap(abilityLists);

    if (!isRecord(node)) return [];

    return Object.entries(node).flatMap(([key, value]) => [
        ...(key === 'abilities' && Array.isArray(value) ? [value] : []),
        ...abilityLists(value),
    ]);
}

describe('blocks', () => {
    it.each([
        [
            { kind: 'modifyStat', stat: 'morale', value: 2 },
            { kind: 'modifyStat', stat: 'scale', scale: 'courage', value: 2 },
        ],
        [
            { kind: 'changeMorale', delta: -1, target: 'enemies' },
            {
                kind: 'changeScale',
                scale: 'courage',
                op: 'add',
                amount: -1,
                target: 'enemies',
            },
        ],
        [
            { kind: 'flag', flag: 'noNegativeMorale' },
            { kind: 'flag', flag: 'scaleFloor', scale: 'courage', value: 0 },
        ],
        [
            { kind: 'flag', flag: 'minMorale', value: 1 },
            { kind: 'flag', flag: 'scaleFloor', scale: 'courage', value: 1 },
        ],
        [
            { kind: 'flag', flag: 'moraleChance', percent: 10 },
            { kind: 'flag', flag: 'scaleChance', scale: 'courage', percent: 10 },
        ],
        [
            { event: 'moraleCheck', result: 'fail', whose: 'ally' },
            {
                event: 'checkResolved',
                scale: 'courage',
                result: 'fail',
                whose: 'ally',
            },
        ],
        [
            { formula: '5*morale + demoralemax' },
            { formula: '5*scale_courage + demoralemax' },
        ],
    ])('%o', (before, after) => {
        expect(upgrade(before)).toEqual(after);
    });

    it('leaves texts and foreign blocks alone, by reference', () => {
        const node = {
            name: 'morale',
            description: 'raises morale',
            effects: [{ kind: 'modifyStat', stat: 'ac', value: 1 }],
        };

        expect(upgrade(node)).toBe(node);
    });
});

describe.each(FILES)('heroes-homm/%s', (file) => {
    const next = upgrade(read(file));

    it('keeps no old name and changes nothing the second time', () => {
        expect(JSON.stringify(next)).not.toMatch(LEFT);
        expect(upgrade(next)).toBe(next);
    });

    it('passes the ability schema', () => {
        const broken = abilityLists(next).flatMap(
            (list) => AbilitiesSchema.safeParse(list).error?.issues ?? []
        );

        expect(broken).toEqual([]);
    });
});

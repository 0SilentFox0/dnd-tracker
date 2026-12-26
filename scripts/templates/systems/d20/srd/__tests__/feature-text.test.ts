import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const classes: unknown[] = JSON.parse(
    readFileSync(
        join(process.cwd(), 'data/templates/srd-5.2/classes.json'),
        'utf8'
    )
);

function abilities(node: unknown, id: string): Record<string, unknown>[] {
    if (!node || typeof node !== 'object') return [];

    const own =
        'id' in node && node.id === id && 'effects' in node
            ? [node as Record<string, unknown>]
            : [];

    return [
        ...own,
        ...Object.values(node).flatMap((v) => abilities(v, id)),
    ];
}

const first = (id: string) => abilities(classes, id)[0]!;

describe('class features say what their text says', () => {
    it('Sacred Weapon lasts 10 minutes', () => {
        expect(first('sacred-weapon-3').effects).toEqual([
            expect.objectContaining({ duration: { rounds: 100 } }),
        ]);
    });

    it('Roving gives no speed in heavy armor', () => {
        expect(first('roving-6').condition).toEqual({
            type: 'armorWorn',
            categories: ['none', 'light', 'medium'],
        });
    });

    it('Colossus Slayer asks for a target that is missing Hit Points', () => {
        expect(first('colossus-slayer').condition).toEqual({
            type: 'not',
            condition: { type: 'hpAbove', who: 'eventTarget', percent: 100 },
        });
    });
});

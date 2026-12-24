import { describe, expect, it } from 'vitest';

import { elf } from '@/lib/utils/characters/choices/__tests__/fixtures';
import {
    lineageName,
    withClassPicks,
    withClassSubclasses,
} from '@/systems/d20/rules/choices/picks';

describe('picks of the stored classes', () => {
    it('withClassPicks replaces picks of the named classes only', () => {
        expect(
            withClassPicks(
                [
                    { classId: 'c', level: 1 },
                    { classId: 'd', level: 1, choices: { a: [{ id: 'b' }] } },
                ],
                { c: { m: [{ id: 'q' }] } }
            )
        ).toEqual([
            { classId: 'c', level: 1, choices: { m: [{ id: 'q' }] } },
            { classId: 'd', level: 1, choices: { a: [{ id: 'b' }] } },
        ]);
    });

    it('lineageName: option name, null when unpicked, undefined without a lineage', () => {
        expect(
            lineageName(elf, { 'elven-lineage': [{ id: 'wood-elf' }] })
        ).toBe('Wood Elf');
        expect(lineageName(elf, {})).toBeNull();
        expect(
            lineageName(
                { ...elf, choices: elf.choices.filter((c) => !c.lineage) },
                {}
            )
        ).toBeUndefined();
        expect(lineageName(null, {})).toBeUndefined();
    });
});

describe('subclass picks', () => {
    const entries = [
        { classId: 'c', level: 3 },
        { classId: 'd', level: 3, subclassId: 's1' },
    ];

    it('sets an empty subclass, ignores unknown classes', () => {
        expect(withClassSubclasses(entries, { c: 's9', zzz: 's2' })).toEqual([
            { classId: 'c', level: 3, subclassId: 's9' },
            entries[1],
        ]);
    });

    it('the same subclass again is not a conflict', () => {
        expect(withClassSubclasses(entries, { d: 's1' })).toEqual(entries);
    });

    it('a different subclass is a conflict', () => {
        expect(withClassSubclasses(entries, { d: 's2' })).toBeNull();
    });
});

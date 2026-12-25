import { describe, expect, it } from 'vitest';

import { artifactListRow, ROW_DESCRIPTION_LENGTH } from '../list-row';

const long = 'word '.repeat(600).trim();

const item = { id: 'a', name: 'Cloak', slot: 'cloak', description: long };

describe('artifactListRow', () => {
    it('cuts the text of an ungrouped artifact at a word and marks the cut', () => {
        const { description } = artifactListRow(item);

        expect(description?.endsWith('word…')).toBe(true);
        expect(description?.length).toBeGreaterThan(
            ROW_DESCRIPTION_LENGTH - 10
        );
        expect(description?.length).toBeLessThanOrEqual(
            ROW_DESCRIPTION_LENGTH + 1
        );
    });

    it('keeps the whole text of an artifact of a set, whose card shows all of it', () => {
        expect(artifactListRow({ ...item, setId: 's' }).description).toBe(long);
    });

    it('leaves a short text and drops the modifiers', () => {
        const row = artifactListRow({
            ...item,
            description: 'short',
            modifiers: [{ type: 't', value: 'v' }],
        });

        expect(row.description).toBe('short');
        expect(row).not.toHaveProperty('modifiers');
    });
});

import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeModule } from '@/lib/test/fake-modules';

const findMany = vi.fn();

fakeModule('@/lib/db', () => ({ prisma: { character: { findMany } } }));

import { readOwnNotes } from '../private-notes';

const ROOT = path.resolve(__dirname, '../../../..');

beforeEach(() => findMany.mockReset());

describe('hero notes', () => {
    it('are read only for heroes the viewer controls', async () => {
        findMany.mockResolvedValue([{ id: 'a', notes: 'mine' }]);

        expect(await readOwnNotes('u', ['a', 'b'])).toEqual(
            new Map([['a', 'mine']])
        );
        expect(findMany).toHaveBeenCalledWith({
            where: { id: { in: ['a', 'b'] }, controlledBy: 'u' },
            select: { id: true, notes: true },
        });
    });

    it('no heroes, no query', async () => {
        expect((await readOwnNotes('u', [])).size).toBe(0);
        expect(findMany).not.toHaveBeenCalled();
    });

    it('no other query names the column', () => {
        const files = execFileSync(
            'git',
            [
                'grep',
                '--untracked',
                '-lE',
                'notes: (true|false)',
                '--',
                'lib/ai/*.ts',
                'lib/cache/*.ts',
                'lib/server/*.ts',
                'app/*.ts',
                'app/*.tsx',
                'systems/*.ts',
                ':!*/__tests__/*',
            ],
            { cwd: ROOT, encoding: 'utf8' }
        );

        expect(files.trim().split('\n').sort()).toEqual([
            // notes of an imported source, not of a hero
            'lib/server/assistant/actions/compendium-reads.ts',
            'lib/server/characters/operations/notes.ts',
            'lib/server/characters/private-notes.ts',
            'lib/server/compendium-import/http.ts',
        ]);
    });
});

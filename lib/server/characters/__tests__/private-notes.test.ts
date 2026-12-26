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
    it('are read by their author, only for heroes the author controls', async () => {
        findMany.mockResolvedValue([
            { id: 'a', notes: 'mine', notesAuthorId: 'u', keptNotes: [] },
            { id: 'b', notes: 'no author yet', notesAuthorId: null },
            {
                id: 'c',
                notes: 'of the one before',
                notesAuthorId: 'other',
                keptNotes: [],
            },
            {
                id: 'e',
                notes: 'of the one after',
                notesAuthorId: 'other',
                keptNotes: [{ text: 'kept for me' }],
            },
        ]);

        expect(await readOwnNotes('u', ['a', 'b', 'c', 'd'])).toEqual(
            new Map([
                ['a', 'mine'],
                ['b', 'no author yet'],
                ['c', null],
                ['e', 'kept for me'],
            ])
        );
        expect(findMany).toHaveBeenCalledWith({
            where: { id: { in: ['a', 'b', 'c', 'd'] }, controlledBy: 'u' },
            select: {
                id: true,
                notes: true,
                notesAuthorId: true,
                keptNotes: {
                    where: { authorId: 'u' },
                    select: { text: true },
                },
            },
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
                'notes: (true|false)|notesAuthorId|keptNotes|characterKeptNote',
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
            'lib/server/assistant/actions/handoff/compendium-reads.ts',
            'lib/server/characters/private-notes.ts',
            'lib/server/compendium-import/http.ts',
        ]);
    });
});

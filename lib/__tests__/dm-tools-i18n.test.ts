import { describe, expect, it } from 'vitest';

import { DM_TOOLS } from '@/lib/utils/battle/dm-tools';
import en from '@/messages/en/battleDm.json';
import uk from '@/messages/uk/battleDm.json';

type Tools = Record<string, { name?: string; hint?: string }>;

describe('dm tools i18n', () => {
    it.each([
        ['uk', uk],
        ['en', en],
    ])('%s has name and hint for every catalog tool', (_, messages) => {
        const tools = messages.tools as Tools;

        for (const { id } of DM_TOOLS) {
            expect(tools[id]?.name, `${id}.name`).toBeTruthy();
            expect(tools[id]?.hint, `${id}.hint`).toBeTruthy();
        }
    });

    it.each([
        ['uk', uk],
        ['en', en],
    ])('%s has block, drawer and palette texts', (_, messages) => {
        const m = messages as unknown as Record<string, Record<string, string>>;

        for (const id of [
            'battle',
            'party',
            'map',
            'atmosphere',
            'music',
            'soundboard',
        ])
            expect(m.blocks[id]).toBeTruthy();

        for (const key of ['title', 'hide', 'reopen', 'simple', 'advanced'])
            expect(m.drawer[key]).toBeTruthy();

        for (const key of ['title', 'hide', 'show', 'brush', 'done', 'esc'])
            expect(m.palette[key]).toBeTruthy();
    });
});

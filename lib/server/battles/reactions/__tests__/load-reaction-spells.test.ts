import { describe, expect, it, vi } from 'vitest';

import { SPELLS, wizardOf } from '../../__tests__/mutations/reaction-fixtures';
import { loadReactionSpells } from '../load-reaction-spells';

import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const rowsOf = async (ids: string[]) => ids.flatMap((id) => SPELLS[id] ?? []);

describe('loadReactionSpells', () => {
    it('does not load anything without candidates', async () => {
        const load = vi.fn(rowsOf);

        const spent = wizardOf();

        spent.actionFlags = { ...spent.actionFlags, hasUsedReaction: true };

        const map = await loadReactionSpells(
            [wizardOf('plain', []), spent],
            DEFAULT_RULES,
            load
        );

        expect(load).not.toHaveBeenCalled();
        expect(map.size).toBe(0);
    });

    it('keeps only reaction spells with reactionOn', async () => {
        const load = vi.fn(rowsOf);

        const map = await loadReactionSpells(
            [wizardOf('wiz', ['shield', 'counterspell', 'firebolt'])],
            DEFAULT_RULES,
            load
        );

        expect([...map.keys()]).toEqual(['shield']);
    });
});

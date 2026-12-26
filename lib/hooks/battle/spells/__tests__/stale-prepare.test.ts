import { describe, expect, it, vi } from 'vitest';

import { spellBookActions } from '@/lib/hooks/battle/spells/spellBookActions';
import { initialSpellFlow } from '@/lib/utils/battle/flows';

const prepare = async (current: boolean) => {
    const dispatch = vi.fn();

    const onDone = vi.fn();

    for (const answer of [
        () => Promise.resolve(undefined),
        () => Promise.reject(new Error('old')),
    ]) {
        const actions = spellBookActions({
            caster: { battleData: {} },
            scene: { battle: {} },
            source: {},
            selected: { id: 'ray' },
            flow: { state: initialSpellFlow, dispatch },
            ops: { castSpell: { mutateAsync: answer } },
            ticket: () => () => current,
            onDone,
        } as unknown as Parameters<typeof spellBookActions>[0]);

        await actions.prepareCast();
    }

    return { dispatch, onDone };
};

describe('an answer to the preparation of a long cast', () => {
    it('closes and fails only the book it was sent from', async () => {
        const live = await prepare(true);

        expect(live.dispatch.mock.calls).toEqual([
            [{ type: 'CLOSE' }],
            [{ type: 'FAIL', error: 'old' }],
        ]);

        const stale = await prepare(false);

        expect(stale.dispatch).not.toHaveBeenCalled();
        expect(stale.onDone).toHaveBeenCalledTimes(1);
    });
});

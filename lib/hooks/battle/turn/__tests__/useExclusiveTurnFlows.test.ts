import { describe, expect, it } from 'vitest';

import { flowsToClose } from '@/lib/hooks/battle/turn/useExclusiveTurnFlows';

const state = (open: string[]) => ({
    spell: open.includes('spell'),
    attack: open.includes('attack'),
    quick: open.includes('quick'),
});

describe('flowsToClose', () => {
    it('closes the previously open flow when another opens', () => {
        expect(flowsToClose(state(['spell']), state(['spell', 'attack']))).toEqual(
            ['spell']
        );
    });

    it('closes nothing when only one flow is open or one closes', () => {
        expect(flowsToClose(state([]), state(['quick']))).toEqual([]);
        expect(flowsToClose(state(['spell']), state([]))).toEqual([]);
    });
});

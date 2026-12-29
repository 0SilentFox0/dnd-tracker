import { describe, expect, it } from 'vitest';

import { listedPanels } from '../listed-panels';

import { HUD_DEFAULT_BLOCKS } from '@/lib/constants/battle/hud';

describe('listedPanels', () => {
    it('keeps a switched off log in the menu', () => {
        expect(listedPanels(HUD_DEFAULT_BLOCKS, 'dm', [])).toEqual(['log']);
    });

    it('adds the folded blocks first', () => {
        expect(listedPanels(HUD_DEFAULT_BLOCKS, 'dm', ['party'])).toEqual([
            'party',
            'log',
        ]);
    });

    it('does not offer the DM panel to a player', () => {
        expect(
            listedPanels({ ...HUD_DEFAULT_BLOCKS, dm: null }, 'player', [])
        ).toEqual(['log']);
    });
});

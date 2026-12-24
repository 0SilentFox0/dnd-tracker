import { describe, expect, it } from 'vitest';

import {
    type ParticipantToolRef,
    participantToolsOf,
} from '../participant-tools';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';

const p = makeParticipant({ id: 'p' });

const tools = (own: boolean, scene: boolean): ParticipantToolRef[] => [
    { id: 'pLegendary', visible: () => own },
    { id: 'pLair', visible: () => scene, needs: 'pLegendary' },
];

const ids = (own: boolean, scene: boolean) =>
    participantToolsOf(tools(own, scene), p).map((t) => t.id);

describe('participantToolsOf', () => {
    it('sorts by the catalog, not by the composition', () => {
        expect(ids(true, true)).toEqual(['pLair', 'pLegendary']);
    });

    it('a visible tile brings the one it needs', () => {
        expect(ids(false, true)).toEqual(['pLair', 'pLegendary']);
    });

    it('a hidden tile brings nothing', () => {
        expect(ids(true, false)).toEqual(['pLegendary']);
        expect(ids(false, false)).toEqual([]);
    });
});

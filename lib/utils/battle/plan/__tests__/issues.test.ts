import { describe, expect, it } from 'vitest';

import { isRefIssuePath } from '../issues';

describe('isRefIssuePath', () => {
    it('matches participant ref paths only', () => {
        expect(isRefIssuePath('when.participantId')).toBe(true);
        expect(isRefIssuePath('when.who.participantId')).toBe(true);
        expect(isRefIssuePath('actions.0.participantIds.2')).toBe(true);
        expect(isRefIssuePath('actions.0.text')).toBe(false);
        expect(isRefIssuePath('actions.0.participantIds')).toBe(false);
    });
});

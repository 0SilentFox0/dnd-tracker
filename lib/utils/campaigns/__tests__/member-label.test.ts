import { describe, expect, it } from 'vitest';

import { memberLabel } from '../member-label';

describe('memberLabel', () => {
    it('adds the email that tells two players with one name apart', () => {
        expect(memberLabel({ displayName: 'Anna', email: 'a@x.io' })).toBe(
            'Anna (a@x.io)'
        );
        expect(memberLabel({ displayName: 'Anna' })).toBe('Anna');
    });
});

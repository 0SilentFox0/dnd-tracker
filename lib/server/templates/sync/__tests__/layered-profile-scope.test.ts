import { describe, expect, it } from 'vitest';

import { withoutProfileScopes } from '@/lib/server/templates/sync/layered-apply';

const ref = (scope: 'units' | 'unitProfiles' | 'spellProfiles') => ({
    scope,
    key: 'k',
    sourceHash: 'h',
    status: 'updated' as const,
});

describe('withoutProfileScopes', () => {
    it('drops profile refs from apply and ignore, keeps table refs', () => {
        expect(
            withoutProfileScopes({
                apply: [ref('units'), ref('unitProfiles')],
                ignore: [ref('spellProfiles')],
            })
        ).toEqual({ apply: [ref('units')], ignore: [] });
    });
});

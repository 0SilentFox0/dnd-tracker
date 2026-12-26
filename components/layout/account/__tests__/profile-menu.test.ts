import { describe, expect, it } from 'vitest';

import { PROFILE_MENU } from '@/components/layout/account/profile-menu';

describe('PROFILE_MENU', () => {
    it('has unique ids in the expected order', () => {
        expect(PROFILE_MENU.map((e) => e.id)).toEqual([
            'preferences',
            'dice',
            'password',
            'aiKeys',
            'subscription',
            'soundLibrary',
            'help',
            'feedback',
            'switchAccount',
            'signOut',
        ]);
    });

    it('gives every entry exactly one of href/action', () => {
        for (const e of PROFILE_MENU)
            expect('href' in e !== 'action' in e).toBe(true);
    });

    it('keeps hrefs absolute', () => {
        for (const e of PROFILE_MENU)
            if ('href' in e) expect(e.href.startsWith('/')).toBe(true);
    });
});

describe('subscription entry', () => {
    it('links to the stub page', () => {
        expect(PROFILE_MENU.find((e) => e.id === 'subscription')).toMatchObject({
            href: '/settings/subscription',
        });
    });
});

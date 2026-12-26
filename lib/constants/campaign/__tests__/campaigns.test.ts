import { describe, expect, it } from 'vitest';

import {
    DEMO_PROVISIONING_STATUS,
    isDemoCopy,
} from '@/lib/constants/campaign/campaigns';

describe('isDemoCopy', () => {
    it('is true when demoOwnerId is set', () => {
        expect(isDemoCopy({ demoOwnerId: 'u' })).toBe(true);
    });

    it('is false for null or missing owner', () => {
        expect(isDemoCopy({ demoOwnerId: null })).toBe(false);
        expect(isDemoCopy({})).toBe(false);
    });

    it('exposes the provisioning status', () => {
        expect(DEMO_PROVISIONING_STATUS).toBe('provisioning');
    });
});

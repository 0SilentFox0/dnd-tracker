import { describe, expect, it } from 'vitest';

import { refusalReason } from '../refusal-reason';

import { ApiError } from '@/lib/api/client';

const refused = (body?: unknown) => new ApiError('raw', 400, '/x', body);

describe('refusalReason', () => {
    it('names the broken rules once each, and leaves out what only a developer reads', () => {
        const issues = [
            { code: 'custom', path: ['save', 'map', 'blocked'], message: 'Too many terrain cells' },
            { code: 'custom', path: ['save', 'map', 'terrain'], message: 'Too many terrain cells' },
            { code: 'custom', path: ['scene', 'stamps'], message: 'Too many objects.' },
            { code: 'invalid_type', path: ['scene', 'seed'], message: 'Invalid value' },
        ];

        expect(refusalReason(refused({ error: 'Invalid request data', issues }))).toBe('Too many terrain cells; Too many objects');
    });

    it('falls back to the answer itself, and to nothing when there was none', () => {
        expect(refusalReason(refused({ error: 'Request too large.' }))).toBe('Request too large');
        expect(refusalReason(refused())).toBeNull();
        expect(refusalReason(new TypeError('Failed to fetch'))).toBeNull();
    });
});

import { describe, expect, it } from 'vitest';

import {
    assertFingerprint,
    operationHandler,
} from '@/lib/server/common/action-service';
import { ContentError } from '@/lib/server/content/errors';
import { requestDigest } from '@/lib/utils/battle/store/stable-json';

describe('assertFingerprint', () => {
    const state = { a: 1 };

    it('passes without expected or on match', () => {
        expect(() => assertFingerprint(state, undefined, 'e')).not.toThrow();
        expect(() =>
            assertFingerprint(state, requestDigest(state), 'e')
        ).not.toThrow();
    });

    it('throws ContentError 409 on mismatch', () => {
        expect.assertions(2);

        try {
            assertFingerprint(state, 'other', 'changed');
        } catch (error) {
            expect(error).toBeInstanceOf(ContentError);
            expect((error as ContentError).status).toBe(409);
        }
    });
});

describe('operationHandler', () => {
    const handlers = { run: () => 1 };

    it('returns own handler', () => {
        expect(operationHandler(handlers, 'run', 'unknown')).toBe(handlers.run);
    });

    it('rejects inherited and unknown operations with 400', () => {
        expect(() => operationHandler(handlers, 'toString', 'unknown')).toThrow(
            ContentError
        );
        expect(() => operationHandler(handlers, 'nope', 'unknown')).toThrow(
            'unknown'
        );
    });
});

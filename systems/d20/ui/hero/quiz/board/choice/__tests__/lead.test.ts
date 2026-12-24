import { describe, expect, it } from 'vitest';

import { leadOf } from '../lead';

describe('leadOf', () => {
    it('shows a short text whole and says so', () => {
        expect(leadOf(' You gain *Guidance*. ')).toEqual({
            lead: 'You gain Guidance.',
        });
        expect(leadOf(null)).toEqual({});
    });

    it('cuts a long text and names the benefits of a feat', () => {
        expect(leadOf(`${'word '.repeat(50)}\nmore`)).toMatchObject({
            more: true,
        });
        expect(
            leadOf(
                'You gain the following benefits.\n\n**Swift.** A.\n\n**Alert.** B.'
            )
        ).toEqual({ lead: 'Swift · Alert', more: true });
    });
});

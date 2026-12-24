import { describe, expect, it } from 'vitest';

import { parseInline } from '../bold';

describe('parseInline', () => {
    it('reads strong and emphasised parts', () => {
        expect(parseInline('**Two Cantrips.** Take *Guidance* or 2 * 3.')).toEqual([
            { text: 'Two Cantrips.', mark: 'strong' },
            { text: ' Take ' },
            { text: 'Guidance', mark: 'em' },
            { text: ' or 2 * 3.' },
        ]);
    });
});

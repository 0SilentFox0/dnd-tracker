import { describe, expect, it } from 'vitest';

import { profileLead } from '../profile-lead';

import type { RichDoc } from '@/types/scenario';

const p = (text: string) => ({
    type: 'paragraph' as const,
    content: [{ type: 'text' as const, text }],
});

const doc = (...content: RichDoc['content']): RichDoc => ({
    type: 'doc',
    content,
});

describe('profileLead', () => {
    it('is null for an empty doc', () => {
        expect(profileLead(doc())).toBeNull();
        expect(profileLead(doc({ type: 'paragraph' }))).toBeNull();
    });

    it('takes the first paragraph after a heading', () => {
        const heading = {
            type: 'heading' as const,
            content: [{ type: 'text' as const, text: 'Title' }],
        };

        expect(profileLead(doc(heading, p('First.'), p('Second.')))).toBe(
            'First.'
        );
    });

    it('truncates to 240 characters with an ellipsis', () => {
        const lead = profileLead(doc(p('a'.repeat(500))));

        expect(lead).toHaveLength(240);
        expect(lead?.endsWith('…')).toBe(true);
    });
});

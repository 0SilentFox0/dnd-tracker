import { describe, expect, it } from 'vitest';

import { slideTextLead } from '../slide-text';

describe('slideTextLead', () => {
    it('returns the first non-empty line without markdown markers', () => {
        expect(slideTextLead('\n\n## **The gate** opens\nmore')).toBe(
            'The gate opens'
        );
    });

    it('skips table rows and rules', () => {
        expect(slideTextLead('| a | b |\n|---|---|\n---\n- first item')).toBe(
            'first item'
        );
    });

    it('is empty for missing text', () => {
        expect(slideTextLead(undefined)).toBe('');
        expect(slideTextLead('| a |')).toBe('');
    });
});

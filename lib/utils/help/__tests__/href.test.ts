import { describe, expect, it } from 'vitest';

import {
    helpPath,
    inCampaignHelp,
    parseHelpArea,
} from '@/lib/utils/help/href';

describe('helpPath', () => {
    it('builds the home, article, query and area addresses', () => {
        expect(helpPath()).toBe('/help');
        expect(helpPath('dm-ai')).toBe('/help/dm-ai');
        expect(helpPath(undefined, 'a b')).toBe('/help?q=a%20b');
        expect(helpPath(undefined, undefined, 'battle')).toBe(
            '/help?area=battle'
        );
        expect(helpPath(undefined, 'x', 'battle')).toBe(
            '/help?area=battle&q=x'
        );
    });

    it('keeps an area inside the campaign', () => {
        expect(inCampaignHelp('/help?area=ai', 'c1')).toBe(
            '/campaigns/c1/help?area=ai'
        );
    });
});

describe('parseHelpArea', () => {
    it('takes only a known area given once', () => {
        expect(parseHelpArea('world')).toBe('world');
        expect(parseHelpArea('nope')).toBeUndefined();
        expect(parseHelpArea(['world'])).toBeUndefined();
        expect(parseHelpArea(undefined)).toBeUndefined();
    });
});

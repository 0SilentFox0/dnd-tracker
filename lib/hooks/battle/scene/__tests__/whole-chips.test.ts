import { describe, expect, it } from 'vitest';

import { isCutOff } from '../useWholeChips';

const view = { scrollLeft: 100, clientWidth: 200 };

const chip = (offsetLeft: number) => ({ offsetLeft, offsetWidth: 40 });

describe('isCutOff', () => {
    it('keeps a chip that is whole inside the box', () => {
        expect(isCutOff(chip(100), view)).toBe(false);
        expect(isCutOff(chip(260), view)).toBe(false);
    });

    it('hides a chip the box cuts on either side', () => {
        expect(isCutOff(chip(80), view)).toBe(true);
        expect(isCutOff(chip(280), view)).toBe(true);
    });
});

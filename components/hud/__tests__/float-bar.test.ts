import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(path, 'utf8');

describe('bars stuck to the bottom of a phone page', () => {
    it('raise what floats in the corner, above the rail rule', () => {
        const css = read('components/hud/hud.css');

        const rail = css.indexOf('html:has([data-rail-bar]):not(');

        const bar = css.indexOf('html:root:has([data-float-bar])');

        expect(rail).toBeGreaterThan(-1);
        expect(bar).toBeGreaterThan(rail);
    });

    it('include the roster bar of battle preparation', () => {
        expect(
            read('components/battle/setup/participants/RosterPhoneBar.tsx')
        ).toContain('data-float-bar');
    });
});

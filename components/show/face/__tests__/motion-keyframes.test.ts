import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();

const read = (p: string) => readFileSync(join(root, p), 'utf8');

describe('show stage motion classes', () => {
    const stage = read('components/show/stage/ShowStage.tsx');

    const css = read('app/motion.css');

    const classes = [...stage.matchAll(/'(motion-slide-[a-z]+)'/g)].map(
        (m) => m[1]
    );

    it('ShowStage uses the crossfade classes', () => {
        expect(classes.sort()).toEqual(['motion-slide-in', 'motion-slide-out']);
    });

    it.each(['motion-slide-in', 'motion-slide-out'])(
        '%s has a class and a keyframe in motion.css',
        (name) => {
            expect(css).toContain(`.${name} {`);
            expect(css).toContain(`@keyframes ${name} {`);
        }
    );

    it('no legacy animate-slide-* classes remain', () => {
        expect(stage).not.toMatch(/animate-slide-(in|out)/);
    });

    it('crossfade layers carry the letterbox background', () => {
        expect(stage).toContain("'absolute inset-0 bg-[var(--palette-art-shadow)]'");
    });
});

describe('immersive chrome selectors', () => {
    const css = read('components/show/stage/chrome/stage-chrome.css');

    it.each([
        ['data-app-header', 'components/hud/shell/HudShellHeader.tsx'],
        ['data-side-rail', 'components/layout/CampaignRailFrame.tsx'],
        ['data-bottom-bar', 'components/hud/shell/BottomBar.tsx'],
    ])('%s is used by the css and set in the DOM source', (attr, file) => {
        expect(css).toContain(`[${attr}]`);
        expect(read(file)).toContain(attr);
    });

    it('does not rely on class or tag shape', () => {
        expect(css).not.toMatch(/class\*=|body > header|> aside/);
    });
});

describe('Ken Burns motion', () => {
    const css = read('app/motion.css');

    it.each(['in', 'out', 'left', 'right'])('motion-kb-%s has a keyframe and a class', (n) => {
        expect(css).toContain(`@keyframes motion-kb-${n} {`);
        expect(css).toContain(`.motion-kb-${n} {`);
    });

    it('reduced motion switches the animation off', () => {
        const block = css.slice(css.lastIndexOf('.motion-kb-in,'));

        expect(block).toContain('animation: none !important');
    });
});

describe('live exit and laser motion', () => {
    const css = read('app/motion.css');

    it.each(['.motion-layer-exit {', '.motion-reveal-exit {', '@keyframes show-laser-fade {', '@keyframes motion-layer-exit {'])(
        'defines %s',
        (needle) => expect(css).toContain(needle)
    );

    it('reduced motion switches exit fades off', () => {
        expect(css).toMatch(
            /\.motion-layer-exit,\s*\.motion-reveal-exit \{ animation: none !important/
        );
    });
});

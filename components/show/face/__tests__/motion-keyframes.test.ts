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
});

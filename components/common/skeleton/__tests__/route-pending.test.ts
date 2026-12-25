import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const filesOf = (dirs: string[], name: RegExp) =>
    dirs.flatMap((dir) =>
        readdirSync(dir, { recursive: true, encoding: 'utf8' })
            .filter((file) => name.test(file))
            .map((file) => join(dir, file))
    );

const without = (files: string[], ok: (code: string) => boolean) =>
    files.filter((file) => !ok(readFileSync(file, 'utf8')));

describe('loading screens announce a page on its way', () => {
    it('every skeleton with a status role carries the mark', () => {
        const skeletons = filesOf(['components', 'systems'], /Skeleton\.tsx$/);

        expect(skeletons.length).toBeGreaterThan(20);
        expect(
            without(
                skeletons,
                (code) =>
                    !code.includes('role="status"') ||
                    /<(RoutePending|SkeletonPage|FormPageSkeleton)\b/.test(code)
            )
        ).toEqual([]);
    });

    it('no loading screen is empty without the mark', () => {
        const screens = filesOf(['app'], /(\/loading|-route-skeleton)\.tsx$/);

        expect(screens.length).toBeGreaterThan(20);
        expect(
            without(screens, (code) => !/return null|\? null/.test(code))
        ).toEqual([]);
    });
});

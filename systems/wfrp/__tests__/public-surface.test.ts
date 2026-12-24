import { describe, expect, it } from 'vitest';

import { staticGraph } from '@/lib/__tests__/helpers/static-graph';

// the core kit re-exports the battle store (prisma, node:crypto) to every system, the bundler shakes it off
const CORE_KIT = new Set(['lib/utils/battle/kit/index.ts']);

const graphOf = (layer: string) => {
    const { files, packages } = staticGraph(
        [`systems/wfrp/${layer}/public.ts`],
        CORE_KIT
    );

    return { files: [...files], packages: [...packages.keys()] };
};

const SERVER_FILE = /^lib\/(server\/|db\.ts)|^systems\/[^/]+\/server\//;

const SERVER_PACKAGE = /^(@prisma\/|node:)/;

const REACT = /^(react|react-dom|next|next-intl)(\/|$)/;

describe('public surface of the wfrp base', () => {
    it('rules/public needs no server, React or prisma', () => {
        const { files, packages } = graphOf('rules');

        expect(files).toContain('systems/wfrp/rules/slots.ts');
        expect(files.filter((f) => SERVER_FILE.test(f))).toEqual([]);
        expect(files.filter((f) => f.endsWith('.tsx'))).toEqual([]);
        expect(
            packages.filter((p) => SERVER_PACKAGE.test(p) || REACT.test(p))
        ).toEqual([]);
    });

    it.each([
        ['ui', 'systems/wfrp/ui/icons/index.ts'],
        ['hooks', 'systems/wfrp/hooks/useSheetMutation.ts'],
    ])('%s/public needs no server code', (layer, own) => {
        const { files, packages } = graphOf(layer);

        expect(files).toContain(own);
        expect(files.filter((f) => SERVER_FILE.test(f))).toEqual([]);
        expect(packages.filter((p) => SERVER_PACKAGE.test(p))).toEqual([]);
    });
});

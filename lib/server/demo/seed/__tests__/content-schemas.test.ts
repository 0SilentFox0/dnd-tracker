import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import {
    demoGmNotes,
    demoIds,
    demoSceneContent,
} from '@/data/example-demo-content';
import { demoExtraPages } from '@/data/example-demo-extra';
import { scenarioContentSchema } from '@/lib/schemas/scenario';

describe('seeded demo scenario content', () => {
    const ids = demoIds('c'.repeat(25));

    const resolve = {
        unit: (name: string) => `u-${name}`.slice(0, 25),
        spell: (name: string) => `s-${name}`.slice(0, 25),
    };

    const pages = [
        { title: 'scene', content: demoSceneContent(ids) },
        { title: 'notes', content: demoGmNotes(ids) },
        ...demoExtraPages(ids, resolve),
    ];

    it('has the five seeded pages', () => {
        expect(pages).toHaveLength(5);
    });

    it.each(pages.map((page) => [page.title, page.content] as const))(
        'page %s passes scenarioContentSchema',
        (_title, content) => {
            expect(
                scenarioContentSchema.safeParse(content).error
            ).toBeUndefined();
        }
    );
});

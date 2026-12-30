import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import campaign from '@/data/templates/demo-5e/campaign.json';
import heroes from '@/data/templates/demo-5e/heroes.json';
import lore from '@/data/templates/demo-5e/lore.json';
import scenario from '@/data/templates/demo-5e/scenario.json';
import world from '@/data/templates/demo-5e/world.json';
import { LORE_TEMPLATES } from '@/lib/constants/campaign/lore';
import {
    CALLOUT_KINDS,
    MARK_TYPES,
    NODE_TYPES,
    SECTION_ICON_KEYS,
} from '@/lib/constants/campaign/scenario';
import { scenarioContentSchema } from '@/lib/schemas/campaign/scenario';
import { demoPack } from '@/lib/server/demo/pack';
import { demoIds } from '@/lib/server/demo/seed/ids';
import { demoIdOf, resolveTokens } from '@/lib/server/demo/seed/tokens';
import { updateLocationPageSchema } from '@/lib/server/world/location/page-schema';
import { loreVisibility } from '@/lib/utils/campaign/lore-visibility';
import type { RichNode, ScenarioContent } from '@/types/campaign/scenario';

const ids = demoIds('c'.repeat(25));

const pack = resolveTokens(demoPack(), {
    demo: (path) => demoIdOf(ids, path),
    srd: (table, name) => `${table}-${name}`.slice(0, 25),
});

const nodesOf = (node: RichNode): RichNode[] => [
    node,
    ...(node.content ?? []).flatMap(nodesOf),
];

const richNodes = (pages: ScenarioContent[]) =>
    pages
        .flatMap((page) => page.sections)
        .flatMap((section) => section.rows)
        .flatMap(({ story, notes }) => [story, notes] as RichNode[])
        .flatMap(nodesOf);

describe('demo pack', () => {
    it('keeps every field of the files', () =>
        expect(demoPack()).toMatchObject({
            campaign,
            heroes,
            scenario,
            world,
            lore,
        }));

    it('fills every ready lore chapter, each with text for players', () => {
        const { lore: chapters } = demoPack();

        expect(chapters.flatMap((c) => c.template ?? [])).toEqual([
            ...LORE_TEMPLATES,
        ]);

        for (const { doc } of chapters)
            expect(loreVisibility(doc)).toMatch(/open|mixed/);
    });

    it('leaves no token after resolving', () =>
        expect(JSON.stringify(pack)).not.toMatch(/"(?:demo|srd):/));

    it.each(pack.scenario.pages.map((page) => [page.title, page.content]))(
        'page %s is a scenario page with the ids of the copy',
        (_title, content) =>
            expect(
                scenarioContentSchema.safeParse(content).error
            ).toBeUndefined()
    );

    it('shows every rich text node, mark, callout and section icon of the editor', () => {
        const [scene, notes] = pack.scenario.pages.map((page) => page.content);

        const nodes = richNodes([scene, notes]);

        const sorted = (values: Iterable<unknown>) =>
            [...new Set(values)].sort();

        expect(sorted(nodes.map((n) => n.type))).toEqual(sorted(NODE_TYPES));
        expect(
            sorted(nodes.flatMap((n) => n.marks ?? []).map((m) => m.type))
        ).toEqual(sorted(MARK_TYPES));
        expect(
            sorted(
                nodes
                    .filter((n) => n.type === 'callout')
                    .map((n) => n.attrs?.kind)
            )
        ).toEqual(sorted(CALLOUT_KINDS));
        expect(sorted(scene.sections.map((s) => s.icon))).toEqual(
            sorted(SECTION_ICON_KEYS)
        );
        expect(
            scene.sections
                .flatMap((s) => s.rows)
                .some((row) => row.slide && row.battleId && row.marker)
        ).toBe(true);
    });

    it.each(
        pack.world.locations.map((page) => [page.bannerUrl, page] as const)
    )(
        'location page with the banner %s can be saved and the file exists',
        (bannerUrl, { kind, lore, facts }) => {
            expect(
                updateLocationPageSchema.safeParse({
                    expectedVersion: 1,
                    kind,
                    lore,
                    facts,
                }).success
            ).toBe(true);
            expect(existsSync(join(process.cwd(), 'public', bannerUrl))).toBe(
                true
            );
            expect(JSON.stringify(lore).length).toBeGreaterThan(400);
        }
    );
});

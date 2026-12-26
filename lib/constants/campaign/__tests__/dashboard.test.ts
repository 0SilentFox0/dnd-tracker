import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import {
    dashboardHiddenKeys,
    DM_DASHBOARD_SECTIONS,
    dmDashboardSectionsFor,
    PLAYER_DASHBOARD_SECTIONS,
    PLAYER_LIBRARY_KEYS,
} from '@/lib/constants/campaign/dashboard';
import { matchesQuery } from '@/lib/utils/common/format/text-search';
import uk from '@/messages/uk/dashboard.json';

const ALL = [...DM_DASHBOARD_SECTIONS, ...PLAYER_DASHBOARD_SECTIONS];

/** Guards that send a player back to the campaign */
const DM_GATE =
    /requireCampaignDM|requireMapLibrary|dmSectionLayout|loadSystemDmPage/;

function gatedFiles(href: string): string[] {
    const root = path.join(process.cwd(), 'app/(app)/campaigns/[id]');

    const rel = href.replace(/^\/campaigns\/x/, '');

    const dir = fs.existsSync(path.join(root, rel))
        ? rel
        : '/dm/system/[section]/[[...rest]]';

    const parts = dir.split('/').filter(Boolean);

    return [
        ...parts.map((_, i) => [...parts.slice(0, i + 1), 'layout.tsx']),
        [...parts, 'page.tsx'],
    ]
        .map((p) => path.join(root, ...p))
        .filter(
            (file) =>
                fs.existsSync(file) &&
                DM_GATE.test(fs.readFileSync(file, 'utf8'))
        );
}

describe('what a player is offered', () => {
    const offered = [
        ...PLAYER_DASHBOARD_SECTIONS,
        ...DM_DASHBOARD_SECTIONS.filter((s) =>
            PLAYER_LIBRARY_KEYS.includes(s.key)
        ),
    ];

    it.each(offered.map((s) => [s.key, s.href('x')]))(
        '%s opens for a player',
        (_key, href) => {
            expect(gatedFiles(href)).toEqual([]);
        }
    );

    it('knows a page only the DM opens', () => {
        expect(gatedFiles('/campaigns/x/dm/artifacts')).toHaveLength(1);
        expect(gatedFiles('/campaigns/x/dm/system/skills')).toHaveLength(1);
    });
});

describe('dashboard sections', () => {
    it.each(ALL.map((s) => [s.key, s.href('x')]))(
        '%s: %s веде на існуючу сторінку',
        (_key, href) => {
            const rel = href.replace(/^\/campaigns\/x/, '');

            const pageOf = (r: string) =>
                path.join(
                    process.cwd(),
                    'app/(app)/campaigns/[id]',
                    r,
                    'page.tsx'
                );

            const catchAll = '/dm/system/[section]/[[...rest]]';

            const moduleSection = rel.replace(
                /^\/dm\/system\/[^/]+$/,
                catchAll
            );

            expect(
                fs.existsSync(pageOf(rel)) ||
                    fs.existsSync(pageOf(moduleSection))
            ).toBe(true);
        }
    );

    it('key унікальні в межах списку', () => {
        [DM_DASHBOARD_SECTIONS, PLAYER_DASHBOARD_SECTIONS].forEach((list) => {
            expect(new Set(list.map((s) => s.key)).size).toBe(list.length);
        });
    });

    it('кожна плитка має title, subtitle і keywords у uk', () => {
        for (const s of ALL)
            expect(
                uk.sections[s.key as keyof typeof uk.sections],
                s.key
            ).toMatchObject({
                title: expect.any(String),
                subtitle: expect.any(String),
                keywords: expect.any(String),
            });
    });

    it('пошук за title і keywords', () => {
        const fields = (key: string) => {
            const sec = uk.sections[key as keyof typeof uk.sections];

            return [sec.title, ...sec.keywords.split(',').map((k) => k.trim())];
        };

        const find = (q: string) =>
            DM_DASHBOARD_SECTIONS.filter((s) =>
                matchesQuery(fields(s.key), q)
            ).map((s) => s.key);

        expect(find('моби')).toContain('units');
        expect(find('закл')).toContain('spells');
        expect(find('  СХВАЛ ')).toContain('characters');
    });
});

describe('dashboardHiddenKeys', () => {
    it('never hides the acquaintances tile from the DM, even while the toggle is off', () => {
        expect(
            dashboardHiddenKeys({
                isDM: true,
                hasWorld: false,
                acquaintancesEnabled: false,
            })
        ).not.toContain('acquaintances');
    });

    it('hides the acquaintances tile from players until the toggle is on, and the map until they have one', () => {
        expect(
            dashboardHiddenKeys({
                isDM: false,
                hasWorld: false,
                acquaintancesEnabled: false,
            })
        ).toEqual(['player-world', 'acquaintances']);
        expect(
            dashboardHiddenKeys({
                isDM: false,
                hasWorld: true,
                acquaintancesEnabled: true,
            })
        ).toEqual([]);
    });
});

describe('dashboard tiles follow the DM section menu', () => {
    const keys = (list: { key: string }[]) => list.map((s) => s.key);

    const bare = {
        isTemplate: false,
        classesEnabled: true,
        system: { key: 'dnd5e' },
    };

    const homm = {
        isTemplate: false,
        classesEnabled: false,
        system: { key: 'homm' },
    };

    it('a bare 5e composition has no skills/skill-trees/careers tiles', () => {
        const k = keys(dmDashboardSectionsFor(bare));

        for (const hidden of ['skills', 'skill-trees', 'careers'])
            expect(k).not.toContain(hidden);

        expect(k).toEqual(expect.arrayContaining(['classes', 'spells']));
    });

    it('a skills composition keeps skills and skill-trees', () => {
        expect(keys(dmDashboardSectionsFor(homm))).toEqual(
            expect.arrayContaining(['skills', 'skill-trees'])
        );
    });
});

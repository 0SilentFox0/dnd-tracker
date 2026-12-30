import { ESLint, Linter } from 'eslint';
import { describe, expect, it } from 'vitest';

import {
    readImportsExempt,
    SYSTEM_ROOTS,
} from '@/scripts/shared/system-ratchet';
import {
    baseSurfaces,
    foreignSystemGroup,
    parseKind,
    parseRequires,
} from '@/scripts/shared/system-requires.mjs';

type RuleEntry = [
    string,
    {
        paths?: ({ name: string } | string)[];
        patterns?: {
            group?: string[];
            regex?: string;
            message?: string;
            allowTypeImports?: boolean;
        }[];
    }?,
];

const configOf = async (filePath: string) =>
    (await new ESLint({ cwd: process.cwd() }).calculateConfigForFile(
        filePath
    )) as { rules: Record<string, RuleEntry | undefined> };

const restricted = async (filePath: string) => {
    const config = await configOf(filePath);

    const opts = config.rules['no-restricted-imports']?.[1];

    return {
        groups: (opts?.patterns ?? []).flatMap((p) => p.group ?? []),
        names: (opts?.paths ?? []).map((p) =>
            typeof p === 'string' ? p : p.name
        ),
        zone: (config.rules['systems/zone']?.[1]?.patterns ?? []).flatMap(
            (p) => p.group ?? []
        ),
        bans: (opts?.patterns ?? []).flatMap(({ regex, message }) =>
            regex ? [{ regex, message }] : []
        ),
    };
};

const ZONE = '@/systems/*';

describe('system import zones', () => {
    it.each([
        'lib/utils/battle/foo.ts',
        'components/characters/Foo.tsx',
        'lib/hooks/characters/useX.ts',
        'app/api/campaigns/foo/route.ts',
    ])('%s may reach systems only through the roots', async (file) => {
        const r = await restricted(file);

        expect(r.zone).toContain(ZONE);
    });

    it.each(['types/foo.ts', 'scripts/foo.ts'])(
        '%s may reach systems only through the roots',
        async (file) => expect((await restricted(file)).zone).toContain(ZONE)
    );

    it('keeps the layer rules next to the zone', async () => {
        expect((await restricted('lib/utils/battle/foo.ts')).names).toContain(
            '@/lib/db'
        );
        expect((await restricted('lib/utils/battle/foo.ts')).groups).toContain(
            '@/app'
        );
        expect(
            (await restricted('components/characters/Foo.tsx')).groups
        ).toContain('@/lib/api');
        expect(
            (await restricted('lib/utils/battle/modes/maze/foo.ts')).zone
        ).toContain(ZONE);
    });

    it.each([...SYSTEM_ROOTS, ...readImportsExempt().map((e) => e.file)])(
        '%s is outside the zone and keeps its layer rules',
        async (file) => {
            const r = await restricted(file);

            expect(r.zone).toEqual([]);
            expect(r.groups.length).toBeGreaterThan(0);
        }
    );

    it('does not cover tests, system code or the template system scripts', async () => {
        for (const file of [
            'lib/utils/battle/__tests__/foo.test.ts',
            'systems/wfrp/rules/x.ts',
            'scripts/templates/systems/wfrp/x.ts',
            'scripts/templates/systems/homm/x.ts',
        ])
            expect((await restricted(file)).zone).toEqual([]);
    });

    it('lets ui/** import wire types from systems/*/api but not values', async () => {
        const config = await configOf('systems/wfrp/ui/x.tsx');

        const pattern = config.rules[
            'no-restricted-imports'
        ]?.[1]?.patterns?.find((p) => p.group?.includes('@/systems/*/api'));

        expect(pattern?.allowTypeImports).toBe(true);
    });

    it('applies layer rules inside a system', async () => {
        const rules = await restricted('systems/wfrp/rules/x.ts');

        expect(rules.names).toContain('@/lib/db');
        expect(rules.groups).toEqual(
            expect.arrayContaining(['@/app', '@/scripts', '@/lib/server'])
        );

        const ui = await restricted('systems/wfrp/ui/x.tsx');

        expect(ui.groups).toEqual(
            expect.arrayContaining(['@/lib/api', '@/systems/*/api', '@/app'])
        );

        expect(rules.groups).toEqual(
            expect.arrayContaining([
                '@/lib/utils/api/*',
                '!@/lib/utils/api/content-error',
            ])
        );

        expect(ui.names).toContain('@/lib/db');
        expect(ui.groups).toEqual(
            expect.arrayContaining(['@/lib/server', '@/systems/*/server'])
        );

        const hooks = await restricted('systems/wfrp/hooks/x.ts');

        expect(hooks.names).toContain('@/lib/db');
        expect(hooks.groups).toEqual(
            expect.arrayContaining([
                '@/lib/server',
                '@/lib/server/*',
                '@/systems/*/server',
                '@/systems/*/server/*',
            ])
        );

        for (const file of [
            'systems/wfrp/hooks/x.ts',
            'systems/wfrp/api/x.ts',
            'systems/wfrp/server/x.ts',
        ])
            expect((await restricted(file)).groups).toEqual(
                expect.arrayContaining(['@/app', '@/scripts'])
            );
    });
});

describe('system requires isolation', () => {
    const ids = ['alpha', 'beta', 'gamma'];

    it('forbids every other system when nothing is required', () => {
        expect(foreignSystemGroup('alpha', ids, () => [])).toEqual([
            '@/systems/beta/**',
            '@/systems/gamma/**',
        ]);
    });

    it('allows the required module folders and forbids the rest', () => {
        const requires = (id: string) =>
            id === 'beta' ? parseRequires('requires: ["alpha", "d20"],') : [];

        expect(foreignSystemGroup('beta', ids, requires)).toEqual([
            '@/systems/gamma/**',
        ]);
        expect(foreignSystemGroup('gamma', ids, requires)).toEqual([
            '@/systems/alpha/**',
            '@/systems/beta/**',
        ]);
    });

    it('parses requires from meta source and ignores other arrays', () => {
        expect(
            parseRequires(
                'keys: ["x"],\n requires: [\n"a", \'b\',\n],\n conflicts: ["c"]'
            )
        ).toEqual(['a', 'b']);
        expect(parseRequires('keys: ["x"]')).toEqual([]);
    });
});

describe('public surface of a base', () => {
    const requires: Record<string, string[]> = {
        heroscaling: ['d20'],
        wfrpdowntime: ['wfrp', 'wfrpcareers'],
        wfrpcareers: ['wfrp'],
    };

    const banned = (id: string, spec: string) =>
        new Linter()
            .verify(`import { x } from '${spec}';\n`, {
                rules: {
                    'no-restricted-imports': [
                        'error',
                        {
                            patterns: baseSurfaces(
                                id,
                                (s: string) => requires[s] ?? [],
                                (s: string) => s === 'd20' || s === 'wfrp'
                            ).map(({ regex }: { regex: string }) => ({
                                regex,
                            })),
                        },
                    ],
                },
            })
            .map((m) => m.ruleId)
            .includes('no-restricted-imports');

    it.each([
        '@/systems/wfrp',
        '@/systems/wfrp/rules/state',
        '@/systems/wfrp/rules/public/deep',
        '@/systems/wfrp/server/talent-stats',
        '@/systems/wfrp/api/public',
        '@/systems/wfrp/constants/errors',
        '@/systems/wfrp/ui',
    ])('an addon of wfrp may not import %s', (spec) => {
        expect(banned('wfrpdowntime', spec)).toBe(true);
    });

    it.each([
        '@/systems/wfrp/rules/public',
        '@/systems/wfrp/server/public',
        '@/systems/wfrp/ui/public',
        '@/systems/wfrp/hooks/public',
        '@/systems/wfrpdowntime/rules/state',
        '@/systems/wfrpcareers/rules/career',
        '@/lib/utils/common/rng',
    ])('an addon of wfrp may import %s', (spec) => {
        expect(banned('wfrpdowntime', spec)).toBe(false);
    });

    it('d20 opens only rules/public', () => {
        expect(banned('heroscaling', '@/systems/d20/rules/public')).toBe(false);
        expect(banned('heroscaling', '@/systems/d20/rules/state')).toBe(true);
        expect(banned('heroscaling', '@/systems/d20/ui/public')).toBe(true);
    });

    it('a system that requires no base has no ban', () => {
        expect(
            baseSurfaces(
                'wfrp',
                () => [],
                () => true
            )
        ).toEqual([]);
    });

    it('the config applies the ban to the addons of d20 and to no base or preset', async () => {
        for (const layer of ['rules', 'server', 'ui', 'hooks'])
            expect(
                (await restricted(`systems/heroscaling/${layer}/x.ts`)).bans
            ).toEqual([
                {
                    regex: '^@/systems/d20(?:$|/(?!(?:rules)/public$))',
                    message:
                        'Аддон бере з d20 лише публічну поверхню: @/systems/d20/rules/public.',
                },
            ]);

        for (const id of ['d20', 'dnd5e', 'homm', 'wfrp'])
            expect((await restricted(`systems/${id}/rules/x.ts`)).bans).toEqual(
                []
            );
    });

    it('a module with a public file is taken through it only', async () => {
        const { bans } = await restricted('systems/wfrpdowntime/rules/x.ts');

        expect(bans.map((b) => b.message)).toContain(
            'Аддон бере з wfrpcareers лише публічну поверхню: @/systems/wfrpcareers/rules/public, @/systems/wfrpcareers/server/public, @/systems/wfrpcareers/ui/public, @/systems/wfrpcareers/hooks/public.'
        );
    });

    it('parses the kind of a system and not of its content rows', () => {
        expect(
            parseKind(
                "module: 'wfrp',\n kind: 'base',\n rows: [{ kind: 'careers' }]"
            )
        ).toBe('base');
        expect(parseKind("rows: [{ kind: 'careers' }]")).toBeUndefined();
    });
});

describe('shared layer of systems', () => {
    const SHARED = '@/systems/_shared/**';

    const sharedZone = async (file: string) =>
        (
            (await configOf(file)).rules['shared/zone']?.[1]?.patterns ?? []
        ).flatMap((p) => p.group ?? []);

    it('imports no system', async () => {
        const { groups } = await restricted('systems/_shared/rules/x.ts');

        expect(groups).toEqual(
            expect.arrayContaining([
                '@/systems/d20/**',
                '@/systems/wfrp/**',
            ])
        );
    });

    it.each([
        'lib/utils/battle/foo.ts',
        'components/characters/Foo.tsx',
        'app/api/campaigns/foo/route.ts',
        ...SYSTEM_ROOTS.filter(
            (f) =>
                /^(app|components|lib|types|scripts)\//.test(f) &&
                !f.startsWith('scripts/templates/systems/')
        ),
        ...readImportsExempt().map((e) => e.file),
    ])('%s does not take it', async (file) => {
        expect(await sharedZone(file)).toContain(SHARED);
    });

    it.each(['d20', 'wfrp'])('%s takes it', async (id) => {
        const file = `systems/${id}/rules/x.ts`;

        expect((await restricted(file)).groups).not.toContain(SHARED);
        expect(await sharedZone(file)).toEqual([]);
    });

    it('keeps systems apart from each other', async () => {
        expect((await restricted('systems/d20/rules/x.ts')).groups).toContain(
            '@/systems/wfrp/**'
        );
    });
});

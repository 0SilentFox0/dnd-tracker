import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'eslint/config';
import { builtinRules } from 'eslint/use-at-your-own-risk';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import typescriptParser from '@typescript-eslint/parser';
import importPlugin from 'eslint-plugin-import';
import reactPlugin from 'eslint-plugin-react';
import reactRefreshPlugin from 'eslint-plugin-react-refresh';
import simpleImportSortPlugin from 'eslint-plugin-simple-import-sort';
import prettierConfig from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import {
    isAllowedCorePath,
    layerOfFile,
} from './scripts/shared/system-core-roots.mjs';
import {
    baseSurfaces,
    foreignSystemGroup,
    isSystemDir,
    readKind,
    readRequires,
    SHARED_DIR,
} from './scripts/shared/system-requires.mjs';
import {
    RAW_CONTROL_FILES,
    RAW_CONTROL_IGNORES,
    rawControlsPlugin,
} from './eslint/raw-controls.mjs';
import {
    UI_LAYER_IGNORES,
    UI_LAYER_ZONES,
} from './scripts/shared/ui-layers.mjs';

const DIALOG_RESTRICTED_PATHS = [
    {
        name: '@/components/ui/dialog',
        message:
            'Використайте ResponsiveDialog з @/components/ui/responsive-dialog',
    },
    {
        name: '@/components/ui/alert-dialog',
        message: 'Використайте useConfirm з @/lib/hooks/common',
    },
    {
        name: 'vaul',
        message:
            'Використайте ResponsiveDialog з @/components/ui/responsive-dialog',
    },
];

const THREE_RESTRICTED_PATH = {
    name: 'three',
    message: 'three лише в components/dice/scene.ts (лінивий чанк)',
};

const THREE_IMPORT_PATTERN = {
    group: ['three/*'],
    message: THREE_RESTRICTED_PATH.message,
};

// next/font/google тягне шрифти з мережі під час збірки й ламає деплой
const GOOGLE_FONT_RESTRICTED_PATH = {
    name: 'next/font/google',
    message:
        'Шрифти локальні: додайте файл у public/fonts і @font-face в app/fonts.css',
};

const RESTRICTED_PATHS = [
    ...DIALOG_RESTRICTED_PATHS,
    THREE_RESTRICTED_PATH,
    GOOGLE_FONT_RESTRICTED_PATH,
];

const API_IMPORT_PATTERN = {
    group: ['@/lib/api', '@/lib/api/*'],
    message:
        'Компоненти не ходять в API — використайте хук із @/lib/hooks/<domain>.',
};

const APP_IMPORT_PATTERN = {
    group: ['@/app', '@/app/*'],
    message:
        'lib не залежить від app: винесіть код у lib/server/<domain> і імпортуйте його з роутів.',
};

const APP_API_IMPORT_PATTERN = {
    group: ['@/app/api', '@/app/api/*'],
    message:
        'Сторінки й компоненти не імпортують із app/api: винесіть код у lib/server/<domain>.',
};

const AI_IN_ASSISTANT_PATTERN = {
    group: [
        '@/lib/ai/chat',
        '@/lib/ai/chat/*',
        '@/lib/ai/tools',
        '@/lib/ai/tools/*',
        '@/lib/ai/context',
        '@/lib/ai/context/*',
        '@/lib/ai/context/http',
        '@/lib/ai/chat/recovered-state',
        '@/lib/ai/proposals',
    ],
    message:
        'lib/ai — адаптер над lib/server/assistant, не навпаки: спільний код винесіть у lib/utils або lib/server/assistant.',
};

const DICE_SCENE_FILE = 'components/dice/scene.ts';
const DICE_THREE_FILES = [
    DICE_SCENE_FILE,
    'components/dice/renderer.ts',
    'components/dice/materials.ts',
    'components/dice/die-factory.ts',
    'components/dice/face-pose.ts',
    'components/dice/showcase/showcase.ts',
    'components/dice/showcase/dice.ts',
    'components/dice/showcase/stage.ts',
    'components/dice/showcase/textures.ts',
    'components/dice/preset-render.ts',
];

const MODE_IMPORT_PATTERN = {
    group: [
        '@/lib/utils/battle/modes/maze*',
        '@/lib/hooks/battle/modes/maze*',
        '@/components/battle/modes/maze*',
    ],
    message:
        'Режим карти — лише через реєстр (@/lib/utils/battle/modes, @/components/battle/modes).',
};

const SYSTEM_IDS = readdirSync(new URL('./systems', import.meta.url), {
    withFileTypes: true,
})
    .filter((d) => d.isDirectory() && isSystemDir(d.name))
    .map((d) => d.name);

const SYSTEM_ROOTS = [
    'lib/utils/rules/systems/meta.ts',
    'lib/constants/content/kinds.ts',
    'lib/utils/rules/systems/registry.ts',
    'lib/utils/rules/systems/sections.ts',
    'lib/utils/rules/systems/rules-presets.ts',
    'components/systems/registry.ts',
    'components/systems/install.ts',
    'lib/server/systems/registry.ts',
    'lib/workers/battle-sim/systems.ts',
    'lib/schemas/characters/systems-hero.ts',
    'lib/utils/rules/systems/content-columns.ts',
    'lib/utils/abilities/schema/system-effects.ts',
    'lib/utils/abilities/registry/effects/system-rows.ts',
    'lib/utils/abilities/schema/system-flags.ts',
    'lib/utils/abilities/registry/effects/system-flag-rows.ts',
    'lib/utils/abilities/schema/system-triggers.ts',
    'lib/utils/abilities/schema/module-effects.ts',
    'lib/utils/abilities/registry/effects/module-effect-rows.ts',
    'lib/utils/abilities/registry/system-variables.ts',
    'lib/utils/abilities/templates/system-recipes.ts',
    'lib/utils/abilities/build/system-sources.ts',
    'lib/utils/content/import/fields/system-specs.ts',
    'scripts/templates/systems/index.ts',
    'scripts/templates/systems/adapters.ts',
];

const SYSTEM_IMPORT_EXEMPT = JSON.parse(
    readFileSync(
        new URL('./ratchets/system-imports-exempt.json', import.meta.url),
        'utf8'
    )
).map((e) => e.file.replace(/[[\]]/g, '\\$&'));

const uiLayersPlugin = {
    rules: { zone: builtinRules.get('no-restricted-imports') },
};

const UI_LAYERS_EXEMPT = JSON.parse(
    readFileSync(
        new URL('./ratchets/ui-layers-exempt.json', import.meta.url),
        'utf8'
    )
).map((e) => e.file.replace(/[[\]]/g, '\\$&'));

const RAW_CONTROLS_EXEMPT = JSON.parse(
    readFileSync(
        new URL('./ratchets/raw-controls-exempt.json', import.meta.url),
        'utf8'
    )
).map((e) => e.file.replace(/[[\]]/g, '\\$&'));

const SYSTEM_ZONE_PATTERN = {
    group: ['@/systems/*', '@/systems/**'],
    message:
        'Система — лише через реєстри (D38): корені SYSTEM_ROOTS або ratchets/system-imports-exempt.json',
};

const SHARED_ZONE_PATTERN = {
    group: [`@/systems/${SHARED_DIR}`, `@/systems/${SHARED_DIR}/**`],
    message: 'systems/_shared is for systems only; core takes nothing from it',
};

const SYSTEM_KIT_RULE = {
    meta: { type: 'problem', schema: [] },
    create: (context) => {
        const file = path.relative(import.meta.dirname, context.filename);

        const layer = layerOfFile(file.split(path.sep).join('/'));

        const check = ({ source }) => {
            const spec = source?.value;

            if (typeof spec !== 'string' || !spec.startsWith('@/')) return;

            if (!isAllowedCorePath(spec, layer))
                context.report({
                    node: source,
                    message: `Система бере з ядра лише через kit (docs/architecture/rule-systems.md): ${spec}`,
                });
        };

        return {
            ImportDeclaration: check,
            ImportExpression: check,
            ExportNamedDeclaration: check,
            ExportAllDeclaration: check,
            TSImportType: (node) =>
                check({ source: node.source ?? node.argument?.literal }),
        };
    },
};

const SYSTEM_OWNED_FILES = [
    'lib/utils/rules/systems/**',
    'lib/hooks/systems/**',
    'components/systems/**',
    'systems/**',
];

const SYSTEMS_DIR = new URL('./systems/', import.meta.url);

const requiresOf = (id) => readRequires(SYSTEMS_DIR, id);

const isBase = (id) => readKind(SYSTEMS_DIR, id) === 'base';

// A base, or a module that states what others may take from it
const hasSurface = (id) =>
    isBase(id) || existsSync(new URL(`${id}/rules/public.ts`, SYSTEMS_DIR));

// Presets compose d20 directly and may use its internals; keep in sync with new presets
const D20_PRESETS = [
    // <systems:generated>
    'd20',
    'dnd5e',
    'homm',
    // </systems:generated>
];

const SYSTEM_SELF_PATTERNS = (id) => [
    ...(D20_PRESETS.includes(id)
        ? []
        : baseSurfaces(id, requiresOf, hasSurface).map(
              ({ base, open, regex }) => ({
                  regex,
                  message: `Аддон бере з ${base} лише публічну поверхню: ${open.join(', ')}.`,
              })
          )),
    ...(foreignSystemGroup(id, SYSTEM_IDS, requiresOf).length > 0
        ? [
              {
                  group: foreignSystemGroup(id, SYSTEM_IDS, requiresOf),
                  message:
                      'Система не імпортує іншу систему (крім модулів зі своїх requires).',
              },
          ]
        : []),
    {
        group: ['@/app', '@/app/*', '@/scripts', '@/scripts/*'],
        message: 'Система не залежить від app і scripts.',
    },
    MODE_IMPORT_PATTERN,
    THREE_IMPORT_PATTERN,
];

const SERVER_IMPORT_PATTERN = {
    group: ['@/lib/server', '@/lib/server/*'],
    message: 'rules/** — чиста логіка без сервера.',
};

const SYSTEM_SERVER_IMPORT_PATTERN = {
    group: [
        '@/lib/server',
        '@/lib/server/*',
        '@/systems/*/server',
        '@/systems/*/server/*',
    ],
    message: 'ui/** і hooks/** не імпортують сервер.',
};

const API_UTILS_IMPORT_PATTERN = {
    group: ['@/lib/utils/api/*', '!@/lib/utils/api/content-error'],
    message: 'rules/** — лише @/lib/utils/api/content-error з утиліт API.',
};

const SYSTEM_API_IMPORT_PATTERN = {
    group: ['@/systems/*/api', '@/systems/*/api/*'],
    allowTypeImports: true,
    message: 'ui/** не ходить в API — використайте хук із systems/<id>/hooks.',
};

const SYSTEM_LAYERS = (id) => {
    const self = SYSTEM_SELF_PATTERNS(id);

    const layer = (dir, paths, patterns, extraIgnores = []) => ({
        files: [`systems/${id}/${dir}/**/*.{ts,tsx}`],
        ignores: ['**/__tests__/**', '**/*.test.{ts,tsx}', ...extraIgnores],
        rules: {
            'no-restricted-imports': [
                'error',
                { paths, patterns: [...self, ...patterns] },
            ],
        },
    });

    return [
        layer('*', RESTRICTED_PATHS, []),
        layer(
            'rules',
            [...RESTRICTED_PATHS, DB_IMPORT_PATH],
            [SERVER_IMPORT_PATTERN, API_UTILS_IMPORT_PATTERN]
        ),
        layer(
            'ui',
            [...RESTRICTED_PATHS, DB_IMPORT_PATH],
            [
                API_IMPORT_PATTERN,
                APP_API_IMPORT_PATTERN,
                SYSTEM_API_IMPORT_PATTERN,
                SYSTEM_SERVER_IMPORT_PATTERN,
            ]
        ),
        layer(
            'hooks',
            [...RESTRICTED_PATHS, DB_IMPORT_PATH],
            [SYSTEM_SERVER_IMPORT_PATTERN]
        ),
        layer('api', RESTRICTED_PATHS, []),
        layer('server', RESTRICTED_PATHS, []),
    ].map((block, i) =>
        i === 0 ? { ...block, files: [`systems/${id}/**/*.{ts,tsx}`] } : block
    );
};

const MODE_OWNED_FILES = [
    'lib/utils/battle/modes/**',
    'lib/hooks/battle/modes/**',
    'components/battle/modes/**',
    'lib/server/battles/mutations/maze/**',
    'lib/server/battles/mutations/maze-mark/**',
    'lib/server/battles/mutations/move/**',
];

// the battle actions run without a database only in the simulation worker
const BATTLE_ENGINE_LAYER = {
    files: [
        'lib/{api,hooks,utils,workers}/**/*.{ts,tsx}',
        'components/**/*.{ts,tsx}',
    ],
    ignores: [
        'lib/workers/battle-sim/**',
        '**/__tests__/**',
        '**/*.test.{ts,tsx}',
    ],
    plugins: {
        'battle-engine': {
            rules: { zone: builtinRules.get('no-restricted-imports') },
        },
    },
    rules: {
        'battle-engine/zone': [
            'error',
            {
                patterns: [
                    {
                        group: ['@/lib/server/battles/mutations/*/*'],
                        allowTypeImports: true,
                        message:
                            'Дії бою поза сервером кличе лише lib/workers/battle-sim.',
                    },
                ],
            },
        ],
    },
};

const DB_IMPORT_PATH = {
    name: '@/lib/db',
    message:
        'lib/utils — чиста логіка без БД: завантаження в lib/server/<domain> (ratchet-список DB_IN_UTILS_EXEMPT лише скорочується).',
};

const DB_IN_UTILS_EXEMPT = ['lib/utils/api/api-auth.ts'];

const I18N_EXEMPT = JSON.parse(
    readFileSync(
        new URL('./ratchets/i18n-exempt.json', import.meta.url),
        'utf8'
    )
).map((e) => e.glob);

const CLAMP_EXEMPT = JSON.parse(
    readFileSync(
        new URL('./ratchets/clamp-inline-exempt.json', import.meta.url),
        'utf8'
    )
).map((e) => e.file.replace(/[[\]]/g, '\\$&'));

const CLAMP_MESSAGE =
    'Use clamp from @/lib/utils/common/clamp (baseline ratchets/clamp-inline-exempt.json only shrinks)';

const MATH_CALL = (name) =>
    `CallExpression[callee.object.name="Math"][callee.property.name="${name}"]`;

const CLAMP_SELECTORS = ['min', 'max'].map(
    (outer) =>
        `${MATH_CALL(outer)}:has(> ${MATH_CALL(outer === 'min' ? 'max' : 'min')})`
);

const CYRILLIC_MESSAGE = 'Текст — у messages/*.json через t()';

const CYRILLIC_SELECTORS = [
    'Literal[value=/[\\u0400-\\u04FF]/]',
    'JSXText[value=/[\\u0400-\\u04FF]/]',
    'TemplateElement[value.raw=/[\\u0400-\\u04FF]/]',
];

const eslintConfig = defineConfig([
    { ignores: ['.superpowers/**'] },
    ...nextVitals,
    ...nextTs,
    {
        ignores: [
            '.claude/**',
            '**/dist/**',
            '**/*.gen.ts',
            '.next/**',
            'out/**',
            'build/**',
            'next-env.d.ts',
        ],
        files: ['**/*.ts', '**/*.tsx', '**/*.js', '**/*.jsx'],
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'module',
            parser: typescriptParser,
            parserOptions: {
                ecmaFeatures: {
                    jsx: true,
                },
            },
        },
        plugins: {
            import: importPlugin,
            react: reactPlugin,
            'react-hooks': reactHooks,
            'react-refresh': reactRefreshPlugin,
            'simple-import-sort': simpleImportSortPlugin,
        },
        settings: {
            react: {
                version: 'detect',
            },
            'import/resolver': {
                typescript: {
                    alwaysTryTypes: true,
                },
            },
        },
        rules: {
            ...reactPlugin.configs.recommended.rules,
            ...reactHooks.configs.recommended.rules,
            ...prettierConfig.rules,
            'react-hooks/exhaustive-deps': 'error',
            'react/prop-types': 'off',
            'react/react-in-jsx-scope': 'off',
            'react-refresh/only-export-components': 'off',
            '@typescript-eslint/no-non-null-assertion': 'warn',
            '@typescript-eslint/no-explicit-any': 'warn',
            '@typescript-eslint/no-empty-object-type': [
                'error',
                {
                    allowInterfaces: 'always',
                },
            ],
            '@typescript-eslint/no-namespace': 'off',
            '@typescript-eslint/no-unused-vars': [
                'warn',
                {
                    argsIgnorePattern: '^_',
                    varsIgnorePattern: '^_',
                    ignoreRestSiblings: true,
                },
            ],
            '@typescript-eslint/no-restricted-types': 'warn',
            'simple-import-sort/imports': [
                'error',
                {
                    groups: [
                        [
                            '^react', // Packages. `react` related packages come first.
                            '^next', // Next.js imports
                            '^@?\\w', // Things that start with a letter or `@` followed by a letter.
                        ],
                        [
                            // Absolute imports and Relative imports.
                            '^(utils|services|hooks|types|pages|gql|components|layouts|styles|app-constants|lib|types)(/.*|$)',
                            '^\\.\\.(?!/?$)', // Parent imports.
                            '^\\.\\./?$', // Same-folder imports.
                            '^\\./(?=.*/)(?!/?$)',
                            '^\\.(?!/?$)',
                            '^\\./?$',
                            '^\\.',
                        ],
                        // CSS and assets imports
                        ['^.+\\.gql$', '^.+\\.svg$', '^.+\\.s?css$', '^[^.]'],
                    ],
                },
            ],
            'simple-import-sort/exports': 'error',
            'block-spacing': 'error',
            'no-console': [
                'warn',
                {
                    allow: ['info', 'warn', 'error'],
                },
            ],
            'padding-line-between-statements': [
                'error',
                {
                    blankLine: 'always',
                    prev: [
                        'const',
                        'let',
                        'var',
                        'if',
                        'class',
                        'function',
                        'block',
                    ],
                    next: ['*'],
                },
                {
                    blankLine: 'always',
                    prev: ['*'],
                    next: [
                        'const',
                        'let',
                        'var',
                        'if',
                        'class',
                        'function',
                        'block',
                        'return',
                    ],
                },
            ],
            'react/jsx-key': 'warn',
        },
    },
    {
        files: ['*.gen.ts'],
        rules: {},
    },
    {
        files: ['scripts/**/*.ts', 'app/api/**/*.ts'],
        rules: {
            'no-console': 'off',
        },
    },
    // an enforced CSP blocks code from strings in the browser
    {
        files: ['{app,components,lib,systems}/**/*.{ts,tsx}'],
        ignores: ['**/__tests__/**'],
        rules: {
            'no-eval': 'error',
            'no-new-func': 'error',
            'no-implied-eval': 'error',
        },
    },
    {
        files: ['**/*.{ts,tsx,js,jsx}'],
        ignores: DICE_THREE_FILES,
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    paths: [THREE_RESTRICTED_PATH],
                    patterns: [THREE_IMPORT_PATTERN],
                },
            ],
        },
    },
    {
        files: [
            'app/**/*.{ts,tsx}',
            'components/**/*.{ts,tsx}',
            'lib/**/*.{ts,tsx}',
            'systems/**/*.{ts,tsx}',
        ],
        ignores: ['components/ui/**'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    paths: RESTRICTED_PATHS,
                    patterns: [MODE_IMPORT_PATTERN, THREE_IMPORT_PATTERN],
                },
            ],
            'no-restricted-globals': [
                'error',
                {
                    name: 'confirm',
                    message: 'Використайте useConfirm з @/lib/hooks/common',
                },
                {
                    name: 'alert',
                    message: 'Використайте useNotify з @/lib/hooks/common',
                },
            ],
            'no-restricted-properties': [
                'error',
                {
                    object: 'window',
                    property: 'confirm',
                    message: 'Використайте useConfirm з @/lib/hooks/common',
                },
                {
                    object: 'window',
                    property: 'alert',
                    message: 'Використайте useNotify з @/lib/hooks/common',
                },
            ],
        },
    },
    BATTLE_ENGINE_LAYER,
    {
        files: ['app/**/*.{ts,tsx}', 'components/**/*.{ts,tsx}'],
        ignores: ['app/api/**', 'components/ui/**', '**/__tests__/**'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    paths: RESTRICTED_PATHS,
                    patterns: [
                        API_IMPORT_PATTERN,
                        APP_API_IMPORT_PATTERN,
                        MODE_IMPORT_PATTERN,
                        THREE_IMPORT_PATTERN,
                    ],
                },
            ],
        },
    },
    {
        files: ['lib/**/*.{ts,tsx}'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    paths: RESTRICTED_PATHS,
                    patterns: [
                        APP_IMPORT_PATTERN,
                        MODE_IMPORT_PATTERN,
                        THREE_IMPORT_PATTERN,
                    ],
                },
            ],
        },
    },
    {
        files: ['lib/utils/**/*.{ts,tsx}'],
        ignores: [
            '**/__tests__/**',
            '**/*.test.{ts,tsx}',
            ...DB_IN_UTILS_EXEMPT,
            ...MODE_OWNED_FILES.filter((g) => g.startsWith('lib/utils')),
            ...SYSTEM_OWNED_FILES.filter((g) => g.startsWith('lib/utils')),
        ],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    paths: [...RESTRICTED_PATHS, DB_IMPORT_PATH],
                    patterns: [
                        APP_IMPORT_PATTERN,
                        MODE_IMPORT_PATTERN,
                        THREE_IMPORT_PATTERN,
                    ],
                },
            ],
        },
    },
    {
        files: ['lib/server/assistant/**/*.{ts,tsx}'],
        ignores: ['**/__tests__/**', '**/*.test.{ts,tsx}'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    paths: RESTRICTED_PATHS,
                    patterns: [
                        APP_IMPORT_PATTERN,
                        MODE_IMPORT_PATTERN,
                        THREE_IMPORT_PATTERN,
                        AI_IN_ASSISTANT_PATTERN,
                    ],
                },
            ],
        },
    },
    {
        files: ['**/__tests__/**/*.{ts,tsx}', '**/*.test.{ts,tsx}'],
        ignores: ['components/ui/**'],
        rules: {
            'no-restricted-imports': [
                'error',
                { paths: RESTRICTED_PATHS, patterns: [THREE_IMPORT_PATTERN] },
            ],
        },
    },
    {
        files: MODE_OWNED_FILES.filter((g) => g.startsWith('lib/')).map(
            (glob) => `${glob}/*.{ts,tsx}`
        ),
        ignores: ['**/__tests__/**', '**/*.test.{ts,tsx}'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    paths: RESTRICTED_PATHS,
                    patterns: [APP_IMPORT_PATTERN, THREE_IMPORT_PATTERN],
                },
            ],
        },
    },
    {
        files: ['lib/utils/battle/modes/**/*.{ts,tsx}'],
        ignores: ['**/__tests__/**', '**/*.test.{ts,tsx}'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    paths: [...RESTRICTED_PATHS, DB_IMPORT_PATH],
                    patterns: [APP_IMPORT_PATTERN, THREE_IMPORT_PATTERN],
                },
            ],
        },
    },
    {
        files: SYSTEM_OWNED_FILES.filter((g) => g.startsWith('lib/')).map(
            (glob) => `${glob}/*.{ts,tsx}`
        ),
        ignores: ['**/__tests__/**', '**/*.test.{ts,tsx}'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    paths: RESTRICTED_PATHS,
                    patterns: [
                        APP_IMPORT_PATTERN,
                        MODE_IMPORT_PATTERN,
                        THREE_IMPORT_PATTERN,
                    ],
                },
            ],
        },
    },
    {
        files: ['lib/utils/rules/systems/**/*.{ts,tsx}'],
        ignores: ['**/__tests__/**', '**/*.test.{ts,tsx}'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    paths: [...RESTRICTED_PATHS, DB_IMPORT_PATH],
                    patterns: [
                        APP_IMPORT_PATTERN,
                        MODE_IMPORT_PATTERN,
                        THREE_IMPORT_PATTERN,
                    ],
                },
            ],
        },
    },
    {
        files: ['components/systems/**/*.{ts,tsx}'],
        ignores: ['**/__tests__/**'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    paths: RESTRICTED_PATHS,
                    patterns: [
                        API_IMPORT_PATTERN,
                        APP_API_IMPORT_PATTERN,
                        MODE_IMPORT_PATTERN,
                        THREE_IMPORT_PATTERN,
                    ],
                },
            ],
        },
    },
    ...[...SYSTEM_IDS, SHARED_DIR].flatMap(SYSTEM_LAYERS),
    {
        files: ['components/battle/modes/**/*.{ts,tsx}'],
        ignores: ['**/__tests__/**'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    paths: RESTRICTED_PATHS,
                    patterns: [
                        API_IMPORT_PATTERN,
                        APP_API_IMPORT_PATTERN,
                        THREE_IMPORT_PATTERN,
                    ],
                },
            ],
        },
    },
    {
        files: [
            'app/**/*.{ts,tsx}',
            'components/**/*.{ts,tsx}',
            'lib/**/*.{ts,tsx}',
            'types/**/*.{ts,tsx}',
            'scripts/**/*.{ts,tsx}',
        ],
        ignores: [
            '**/__tests__/**',
            '**/*.test.{ts,tsx}',
            ...SYSTEM_ROOTS,
            ...SYSTEM_IMPORT_EXEMPT,
            'scripts/templates/systems/*/**',
            'scripts/assets/grim-icons/**',
        ],
        plugins: {
            systems: {
                rules: { zone: builtinRules.get('no-restricted-imports') },
            },
        },
        rules: {
            'systems/zone': ['error', { patterns: [SYSTEM_ZONE_PATTERN] }],
        },
    },
    {
        // Unlike `systems/zone`, the system roots get no exception
        files: [
            'app/**/*.{ts,tsx}',
            'components/**/*.{ts,tsx}',
            'lib/**/*.{ts,tsx}',
            'types/**/*.{ts,tsx}',
            'scripts/**/*.{ts,tsx}',
        ],
        ignores: [
            '**/__tests__/**',
            '**/*.test.{ts,tsx}',
            'scripts/templates/systems/**',
        ],
        plugins: {
            shared: {
                rules: { zone: builtinRules.get('no-restricted-imports') },
            },
        },
        rules: {
            'shared/zone': ['error', { patterns: [SHARED_ZONE_PATTERN] }],
        },
    },
    {
        files: ['systems/**/*.{ts,tsx}'],
        ignores: ['**/__tests__/**', '**/*.test.{ts,tsx}'],
        plugins: { 'systems-kit': { rules: { zone: SYSTEM_KIT_RULE } } },
        rules: { 'systems-kit/zone': 'error' },
    },
    {
        files: ['**/*.{ts,tsx}'],
        ignores: ['lib/hooks/**', '**/__tests__/**', '**/*.test.{ts,tsx}'],
        plugins: {
            'hooks-barrel': {
                rules: { deep: builtinRules.get('no-restricted-imports') },
            },
        },
        rules: {
            'hooks-barrel/deep': [
                'error',
                {
                    patterns: [
                        {
                            group: [
                                '@/lib/hooks/*/*',
                                '!@/lib/hooks/battle/modes',
                                '!@/lib/hooks/battle/modes/**',
                                '!@/lib/hooks/abilities/useRecipeValues',
                                '!@/lib/hooks/battle/dev',
                                '!@/lib/hooks/spells/useSpellMechanics',
                                '!@/lib/hooks/spells/useSpellPage',
                                '!@/lib/hooks/spells/useSpellFormState',
                                '!@/lib/hooks/units/useUnitPage',
                                '!@/lib/hooks/units/form',
                                '!@/lib/hooks/races/form',
                                '!@/lib/hooks/content-import/transfer',
                                '!@/lib/hooks/abilities/text',
                                '!@/lib/hooks/artifacts/form',
                                '!@/lib/hooks/campaigns/useModuleDraft',
                                '!@/lib/hooks/abilities/useAbilityComposition',
                                '!@/lib/hooks/auth/useHasSessionCookie',
                                '!@/lib/hooks/common/useDiceRoller',
                                '!@/lib/hooks/terrain/useTerrainAnim',
                                '!@/lib/hooks/battle-maps/useMapGenerator',
                                '!@/lib/hooks/battle-maps/useEditorGenerator',
                                '!@/lib/hooks/battle-maps/useGeneratorSetup',
                                '!@/lib/hooks/call/room',
                                '!@/lib/hooks/show/live',
                                '@/lib/hooks/show/live/*',
                                '!@/lib/hooks/show/live/useLayerExits',
                                '!@/lib/hooks/scenario/useReaderPrefs',
                            ],
                            message:
                                'Хуки — лише з барелю домену (@/lib/hooks/<domain>). useRecipeValues, useBattleMapPlayground, useSpellMechanics, useSpellPage, useSpellFormState, useUnitPage, useModuleDraft, useAbilityComposition (тягнуть zod і реєстр правил в entry-чанки) та useHasSessionCookie (барель auth тягне Supabase у чанк лендінгу) та useDiceRoller (тягне реєстр систем через dice FX) лишаються поза барелем; useReaderPrefs — напряму в StoryChapters (профіль персонажа не тягне zod через барель scenario); useLayerExits імпортується напряму в SlideFace, щоб плеєрська сцена не тягнула барель show; useTerrainAnim — в TerrainAnimLayer, щоб бойовий чанк не тягнув світ і zod через барель terrain; useMapGenerator, useEditorGenerator, useGeneratorSetup тягнуть генератор терейну (zod схема сцени) і тому лежать поза барелем battle-maps. Входи units/form, races/form, artifacts/form, abilities/text і content-import/transfer тримають форми та ядро імпорту поза списками бібліотек.',
                        },
                    ],
                },
            ],
        },
    },
    {
        files: [
            'app/**/*.{ts,tsx}',
            'components/**/*.{ts,tsx}',
            'lib/**/*.{ts,tsx}',
            'systems/**/*.{ts,tsx}',
            'types/**/*.{ts,tsx}',
        ],
        ignores: [
            '**/__tests__/**',
            '**/*.test.{ts,tsx}',
            'lib/utils/rules/index.ts',
        ],
        plugins: {
            fixtures: {
                rules: { zone: builtinRules.get('no-restricted-imports') },
            },
        },
        rules: {
            'fixtures/zone': [
                'error',
                {
                    patterns: [
                        {
                            group: ['**/__tests__/fixtures/*'],
                            message:
                                'DEFAULT_RULES is a test fixture: take the rules of the campaign, SECTION_DEFAULTS for neutral section defaults',
                        },
                    ],
                },
            ],
        },
    },
    {
        files: ['**/*.{ts,tsx,js,jsx,mjs}'],
        ignores: [
            'app/(app)/dev/**',
            'components/battle/dev/**',
            'lib/hooks/battle/dev/**',
            '**/__tests__/**',
            '**/*.test.{ts,tsx}',
        ],
        plugins: {
            'battle-dev': {
                rules: { zone: builtinRules.get('no-restricted-imports') },
            },
        },
        rules: {
            'battle-dev/zone': [
                'error',
                {
                    patterns: [
                        {
                            group: [
                                '@/components/battle/dev',
                                '@/components/battle/dev/**',
                                '@/lib/hooks/battle/dev',
                                '@/lib/hooks/battle/dev/**',
                                '**/battle/dev',
                                '**/battle/dev/**',
                            ],
                            message:
                                'Battle dev playground is reachable only from app/(app)/dev',
                        },
                    ],
                },
            ],
        },
    },
    {
        files: [
            'components/battle/**/*.{ts,tsx}',
            'lib/hooks/battle/**/*.{ts,tsx}',
        ],
        ignores: [
            'components/battle/dev/**',
            'lib/hooks/battle/dev/**',
            '**/__tests__/**',
            '**/*.test.{ts,tsx}',
        ],
        plugins: {
            'battle-dev-rel': {
                rules: { zone: builtinRules.get('no-restricted-imports') },
            },
        },
        rules: {
            'battle-dev-rel/zone': [
                'error',
                {
                    patterns: [
                        {
                            group: ['./dev', './dev/**', '../dev', '../dev/**'],
                            message:
                                'Battle dev playground is reachable only from app/(app)/dev',
                        },
                    ],
                },
            ],
        },
    },
    ...UI_LAYER_ZONES.map((zone) => ({
        files: zone.files,
        ignores: [...UI_LAYER_IGNORES, ...UI_LAYERS_EXEMPT],
        plugins: { 'ui-layers': uiLayersPlugin },
        rules: {
            'ui-layers/zone': [
                'error',
                {
                    patterns: zone.forbidden.map((regex) => ({
                        regex,
                        message: zone.message,
                    })),
                },
            ],
        },
    })),
    {
        files: RAW_CONTROL_FILES,
        ignores: [...RAW_CONTROL_IGNORES, ...RAW_CONTROLS_EXEMPT],
        plugins: { 'raw-controls': rawControlsPlugin },
        rules: { 'raw-controls/no-raw-control': 'error' },
    },
    {
        files: DICE_THREE_FILES,
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    paths: DIALOG_RESTRICTED_PATHS,
                    patterns: [API_IMPORT_PATTERN, MODE_IMPORT_PATTERN],
                },
            ],
        },
    },
    ...[
        {
            ignores: [...I18N_EXEMPT, ...CLAMP_EXEMPT],
            selectors: [
                ...CYRILLIC_SELECTORS.map((selector) => ({
                    selector,
                    message: CYRILLIC_MESSAGE,
                })),
                ...CLAMP_SELECTORS.map((selector) => ({
                    selector,
                    message: CLAMP_MESSAGE,
                })),
            ],
        },
        CLAMP_EXEMPT.length && {
            files: CLAMP_EXEMPT,
            ignores: I18N_EXEMPT,
            selectors: CYRILLIC_SELECTORS.map((selector) => ({
                selector,
                message: CYRILLIC_MESSAGE,
            })),
        },
        I18N_EXEMPT.length && {
            files: I18N_EXEMPT,
            ignores: CLAMP_EXEMPT,
            selectors: CLAMP_SELECTORS.map((selector) => ({
                selector,
                message: CLAMP_MESSAGE,
            })),
        },
    ]
        .filter(Boolean)
        .map(({ files, ignores, selectors }) => ({
            files: files ?? ['**/*.{ts,tsx}'],
            ignores: ['**/__tests__/**', ...ignores],
            rules: { 'no-restricted-syntax': ['error', ...selectors] },
        })),
    {
        files: ['**/*.tsx'],
        rules: {
            'react/no-unescaped-entities': 'warn',
            'react-hooks/static-components': 'off', // Вимикаємо для компонентів, які повертають посилання на існуючі компоненти
        },
    },
]);

export default eslintConfig;

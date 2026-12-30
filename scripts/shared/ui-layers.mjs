export const SYSTEM_UI_KIT = [
    '@/components/character-profile/ProfileContext',
    '@/components/character-profile/combat/CombatRow',
    '@/components/character-profile/combat/RollableCell',
    '@/components/character-profile/combat/RollResultView',
    '@/components/character-profile/rest/RestPills',
    '@/components/rules/RulesSection',
    '@/components/rules/NumberField',
    '@/components/rules/RulesPaths',
    '@/components/battle/hud/DiceInput',
    '@/components/battle/hud/TargetRadioList',
    '@/components/battle/wizards/SpellBook',
    '@/components/battle/wizards/attack/shared',
    '@/components/battle/participants/Section',
    '@/components/spells/book/SpellBookPages',
    '@/components/characters/rest/CharacterPickList',
    '@/components/characters/basic/AlignmentGrid',
    '@/components/characters/skills/CharacterSkillsSection',
    '@/components/characters/quiz/CharacterQuizBody',
    '@/components/characters/quiz/DmQuizView',
    '@/components/characters/quiz/QuizHeroPreview',
    '@/components/characters/quiz/QuizIdentityTiles',
    '@/components/characters/quiz/QuizQuestionList',
    '@/components/characters/quiz/QuizSkillsBoard',
    '@/components/characters/quiz/extras/QuizExtras',
    '@/components/characters/quiz/extras/QuizLevelField',
    '@/components/characters/quiz/extras/QuizRoleFields',
    '@/components/abilities',
    '@/components/abilities/flow/AbilityFlow',
    '@/components/artifacts/ArtifactCard',
    '@/components/content-copy/ContentCopyButton',
    '@/components/feats/ChoicePills',
    '@/components/content-import/shared/ContentTransferButtons',
    '@/components/content-import/shared/SourceNotes',
    '@/components/onboarding/OnboardingHint',
    '@/components/rich-page/profile/SectionHeading',
    '@/components/quiz/QuizShell',
    '@/components/quiz/QuizBusyGuard',
    '@/components/quiz/QuizHeader',
    '@/components/quiz/QuizFooter',
    '@/components/quiz/QuizPortraitDialog',
    '@/components/quiz/HeroPreviewCard',
    '@/components/quiz/NameQuestion',
    '@/components/quiz/SelectQuestion',
    '@/components/quiz/TileQuestion',
    '@/components/quiz/QuizIcons',
    '@/components/quiz/board/BoardPanel',
    '@/components/quiz/board/BoardSection',
    '@/components/quiz/board/BoardEmpty',
    '@/components/quiz/story/HeroStoryBoard',
    '@/components/quiz/story/StoryBiography',
    '@/components/quiz/story/StoryBoard',
];

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

const BOTTOM_COMMON = [
    '^@/(lib/(api|server)|systems)(/|$)',
    '^@/lib/hooks/(?!common(/|$))',
];

export const UI_LAYER_ZONES = [
    {
        name: 'ui',
        files: ['components/ui/**/*.{ts,tsx}'],
        forbidden: [
            '^@/components/(?!ui/|hud/fonts$|hud/surface$|hud/hud\\.css$)',
            '^@/types/',
            '^@/lib/utils/(?!common/)',
            ...BOTTOM_COMMON,
        ],
        message:
            'components/ui is the lowest UI layer: it may import only ui, hud/fonts, hud/surface and common lib code (docs/architecture/ui-layers.md)',
    },
    {
        name: 'hud',
        files: ['components/hud/**/*.{ts,tsx}'],
        forbidden: [
            '^@/components/(?!ui/|hud(/|$))',
            '^@/types/',
            '^@/lib/utils/(?!common/)',
            ...BOTTOM_COMMON,
        ],
        message:
            'components/hud may import only ui, hud and common lib code (docs/architecture/ui-layers.md)',
    },
    {
        name: 'common',
        files: ['components/common/**/*.{ts,tsx}'],
        forbidden: [
            '^@/components/(?!ui/|hud(/|$)|common/)',
            '^@/types/(?!platform/theme$)',
            '^@/lib/utils/(?!common/|text/)',
            ...BOTTOM_COMMON,
        ],
        message:
            'components/common holds domain-free widgets: no domain components or types (docs/architecture/ui-layers.md)',
    },
    {
        name: 'fx',
        files: ['components/fx/**/*.{ts,tsx}'],
        forbidden: [
            '^@/components/(?!ui/|hud(/|$)|common/|dice/|fx/|systems/types$)',
            '^@/lib/(api|server)(/|$)',
        ],
        message:
            'components/fx sits between common and the domains: it may not import battle, spells or other domain components (docs/architecture/ui-layers.md)',
    },
    {
        name: 'system-ui',
        files: ['systems/*/ui/**/*.{ts,tsx}', 'systems/*/hooks/**/*.{ts,tsx}'],
        forbidden: [
            `^@/components/(?!(ui|hud|common)(/|$)|systems/types$|(${SYSTEM_UI_KIT.map((p) => escapeRe(p.slice('@/components/'.length))).join('|')})$)`,
        ],
        message:
            'system UI takes from core only ui/hud/common, components/systems/types and SYSTEM_UI_KIT (scripts/shared/ui-layers.mjs)',
    },
    {
        name: 'lib',
        files: ['lib/**/*.{ts,tsx}'],
        forbidden: ['^@/components/'],
        message:
            'lib must not import components (docs/architecture/ui-layers.md)',
    },
];

export const UI_LAYER_IGNORES = [
    '**/__tests__/**',
    '**/*.test.{ts,tsx}',
    'lib/i18n/test/**',
];

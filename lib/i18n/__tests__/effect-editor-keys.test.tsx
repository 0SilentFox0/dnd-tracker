import type { ReactElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';

vi.mock('next-intl', async () => {
    const { recordingT } = await import('../test/editor-crawler');

    return { useTranslations: recordingT, useLocale: () => 'uk' };
});

vi.mock('@/components/ui/select-field', async () => ({
    SelectField: (await import('../test/editor-crawler')).FakeSelect,
}));

vi.mock('@/components/ui/switch', async () => ({
    Switch: (await import('../test/editor-crawler')).FakeToggle,
}));

vi.mock('@/components/ui/checkbox', async () => ({
    Checkbox: (await import('../test/editor-crawler')).FakeToggle,
}));

vi.mock('@/components/ui/input', async () => ({
    Input: (await import('../test/editor-crawler')).FakeInput,
}));

vi.mock('@/components/ui/button', async (original) => ({
    ...(await original<typeof import('@/components/ui/button')>()),
    Button: (await import('../test/editor-crawler')).FakeButton,
}));

vi.mock('@/components/ui/disclosure', async () => ({
    Disclosure: (await import('../test/editor-crawler')).FakeDisclosure,
}));

vi.mock(
    '@/components/abilities/editor/NestedEffectsEditor',
    async (original) => {
        const { nested } = await import('../test/editor-crawler');

        const { NestedEffectsEditor } =
            await original<
                typeof import('@/components/abilities/editor/NestedEffectsEditor')
            >();

        return { NestedEffectsEditor: nested(NestedEffectsEditor as never) };
    }
);

// the parts of an ability have their own crawls below
vi.mock('@/components/abilities/editor/AbilityListEditor', () => ({
    AbilityListEditor: () => null,
}));

import { DEFAULT_LOCALE, type Namespace } from '../config';
import { crawlEditor, readKey } from '../test/editor-crawler';
import {
    ALWAYS_CORE,
    ENTRIES,
    GRAPHS,
    PAGES,
    systemReads,
} from '../test/system-reads';

import {
    ConditionEditor,
    DEFAULT_CONDITION,
} from '@/components/abilities/editor/ConditionEditor';
import {
    type AbilityEditorContextValue,
    AbilityEditorProvider,
} from '@/components/abilities/editor/editor-context';
import { AbilityFlow } from '@/components/abilities/flow/AbilityFlow';
import { EffectCard } from '@/components/abilities/flow/EffectCard';
import { LimitsSection } from '@/components/abilities/sections/LimitsSection';
import { PerformSection } from '@/components/abilities/sections/PerformSection';
import { SaveSection } from '@/components/abilities/sections/SaveSection';
import { TriggerSection } from '@/components/abilities/sections/TriggerSection';
import { SpellEffectCard } from '@/components/spells/form/effects/SpellEffectCard';
import { ZoneExtrasEditor } from '@/components/spells/form/effects/ZoneExtrasEditor';
import { campaignKeys } from '@/lib/hooks/campaigns';
import { loadMessages } from '@/lib/i18n/scopes/messages';
import { type RouteKey, routeNamespaces } from '@/lib/i18n/scopes/route-scopes';
import { newEffect } from '@/lib/utils/abilities/editor';
import { CONDITION_REGISTRY } from '@/lib/utils/abilities/registry/condition-fields';
import {
    EFFECT_REGISTRY,
    FLAG_FIELDS,
} from '@/lib/utils/abilities/registry/effects';
import { isEffectInComposition } from '@/lib/utils/abilities/registry/effects/ownership';
import { SYSTEM_EFFECT_OWNERSHIP } from '@/lib/utils/abilities/registry/effects/system-rows';
import { TRIGGER_REGISTRY } from '@/lib/utils/abilities/registry/triggers';
import type {
    Ability,
    Condition,
    Effect,
    EffectKind,
    Trigger,
} from '@/lib/utils/abilities/schema';
import { summarizeDraft } from '@/lib/utils/abilities/summary';
import { composition } from '@/lib/utils/rules/systems/catalog';
import { SPELL_EFFECT_TRIGGER } from '@/lib/utils/spells/editor/spell-only';
import {
    SPELL_ONLY_EFFECT_KINDS,
    type SpellEffect,
    type SpellZone,
} from '@/lib/utils/spells/model/schema';

type Texts = Awaited<ReturnType<typeof loadMessages>>;

type Wrap = (
    ui: ReactElement,
    owner?: Partial<AbilityEditorContextValue>
) => ReactElement;

// between them they allow every kind of effect
const TRIGGERS: Trigger[] = [
    { event: 'passive' },
    { event: 'turnStart' },
    { event: 'action' },
];

const ABILITY: Ability = {
    id: 'a',
    name: 'A',
    trigger: TRIGGERS[2],
    effects: [],
};

const Summary = ({ ability }: { ability: Ability }) => (
    <AbilityFlow summary={summarizeDraft(ability)} variant="editor" />
);

const OF_CLASS = {
    classColumns: [{ key: 'ki', label: 'Ki' }],
    grantContext: true,
} satisfies Partial<AbilityEditorContextValue>;

const OF_ITEM = {
    itemCharges: true,
    performChoices: {
        attacks: [{ name: 'Bite' }],
        spells: [{ id: 's', name: 'Light' }],
    },
} satisfies Partial<AbilityEditorContextValue>;

/** Of the whole registry: some effects come only from templates, no list offers them */
const effectsOf = (key: string) =>
    (Object.keys(EFFECT_REGISTRY) as EffectKind[]).filter((kind) =>
        isEffectInComposition(
            { kind },
            composition({ key }),
            SYSTEM_EFFECT_OWNERSHIP
        )
    );

const effectContext = (e: Effect | SpellEffect) =>
    'flag' in e ? `flag.${e.flag}` : e.kind;

function wrapper(key: string): Wrap {
    const client = new QueryClient();

    client.setQueryData(campaignKeys.rules('c'), { system: { key } });

    return function wrap(ui, owner = OF_CLASS) {
        return (
            <QueryClientProvider client={client}>
                <AbilityEditorProvider
                    value={{ campaignId: 'c', errorsByPath: {}, ...owner }}
                >
                    {ui}
                </AbilityEditorProvider>
            </QueryClientProvider>
        );
    };
}

const EDITORS: Record<
    string,
    (args: {
        texts: Texts;
        wrap: Wrap;
        system: string;
    }) => ReturnType<typeof crawlEditor>[]
> = {
    'components/abilities/flow/EffectCard.tsx': ({ texts, wrap, system }) =>
        TRIGGERS.map((trigger) =>
            crawlEditor<Effect>({
                texts,
                start: effectsOf(system).map((k) => newEffect(k, trigger)),
                context: effectContext,
                render: (effect, onChange) =>
                    wrap(
                        <EffectCard
                            effect={effect}
                            trigger={trigger}
                            path="effects.0"
                            actions={{ onChange }}
                        />
                    ),
            })
        ),
    'components/abilities/editor/ConditionEditor.tsx': ({ texts, wrap }) => [
        crawlEditor<Condition>({
            texts,
            start: [DEFAULT_CONDITION],
            context: (c) => `if.${c.type}`,
            render: (condition, onChange) =>
                wrap(
                    <>
                        <ConditionEditor
                            condition={condition}
                            path="condition"
                            actions={{ onChange, onRemove: () => {} }}
                        />
                        <Summary ability={{ ...ABILITY, condition }} />
                    </>
                ),
        }),
    ],
    'components/abilities/editor/AbilityPanel.tsx': ({ texts, wrap }) =>
        [OF_CLASS, OF_ITEM].map((owner) =>
            crawlEditor<Ability>({
                texts,
                start: TRIGGERS.map((trigger) => ({ ...ABILITY, trigger })),
                context: (a) => `on.${a.trigger.event}`,
                render: (ability, onChange) => {
                    const part = {
                        ability,
                        path: 'a',
                        onChange,
                        state: {
                            open: true,
                            onToggle: () => {},
                            summary: null,
                        },
                    };

                    return wrap(
                        <>
                            <TriggerSection {...part} />
                            <LimitsSection {...part} />
                            <SaveSection {...part} />
                            <PerformSection {...part} />
                            <Summary ability={ability} />
                        </>,
                        owner
                    );
                },
            })
        ),
    'components/spells/form/effects/SpellEffectCard.tsx': ({ texts, wrap }) => [
        crawlEditor<SpellEffect>({
            texts,
            start: [newEffect('heal', SPELL_EFFECT_TRIGGER)],
            context: effectContext,
            render: (effect, onChange) =>
                wrap(
                    <SpellEffectCard
                        effect={effect}
                        path="effects.0"
                        actions={{ onChange }}
                    />
                ),
        }),
    ],
    'components/spells/form/effects/ZoneExtrasEditor.tsx': ({
        texts,
        wrap,
    }) => [
        crawlEditor<SpellZone>({
            texts,
            start: [{ rounds: 10 }],
            context: () => 'zone',
            render: (zone, onChange) =>
                wrap(
                    <ZoneExtrasEditor
                        zone={zone}
                        path="zone"
                        onChange={onChange}
                    />
                ),
        }),
    ],
};

const scopeOf = (page: string, key: string) =>
    [
        ...new Set([
            ...ALWAYS_CORE,
            ...GRAPHS.get(page)!.declaredRoutes.flatMap((r) =>
                routeNamespaces(r as RouteKey, { key })
            ),
        ]),
    ].sort() as Namespace[];

const crawled = new Set<string>();

describe.each(ENTRIES)('texts of the ability editors in $key', (entry) => {
    const { key, moduleIds } = entry;

    const readers = new Map(
        PAGES.map((page) => [
            page,
            new Set([
                ...GRAPHS.get(page)!.files,
                ...systemReads(page, moduleIds).map((u) => u.file),
            ]),
        ])
    );

    it.each(Object.keys(EDITORS))(
        '%s',
        async (editor) => {
            const scopes = new Map(
                PAGES.filter((page) => readers.get(page)!.has(editor)).map(
                    (page) => [scopeOf(page, key).join(), page]
                )
            );

            // en has the same keys, parity.test.ts sees to that
            const loaded = await Promise.all(
                [...scopes].map(async ([scope, page]) => ({
                    page,
                    texts: await loadMessages(
                        DEFAULT_LOCALE,
                        scope.split(',') as Namespace[]
                    ),
                }))
            );

            const crawls = EDITORS[editor]({
                texts: loaded[0].texts,
                wrap: wrapper(key),
                system: key,
            });

            for (const { contexts } of crawls)
                contexts.forEach((c) => crawled.add(c));

            const missing = loaded.flatMap(({ page, texts }) =>
                crawls.flatMap(({ reads }) =>
                    [...reads]
                        .filter(
                            ([read]) => typeof readKey(texts, read) !== 'string'
                        )
                        .map(
                            ([read, state]) => `${read} on ${page} for ${state}`
                        )
                )
            );

            expect([...new Set(missing)].sort()).toEqual([]);
        },
        30_000
    );
});

it('the crawls reach every effect, flag, condition and trigger', () => {
    const all = [
        ...Object.keys(EFFECT_REGISTRY).filter((k) => k !== 'flag'),
        ...SPELL_ONLY_EFFECT_KINDS,
        ...Object.keys(FLAG_FIELDS).map((k) => `flag.${k}`),
        ...Object.keys(CONDITION_REGISTRY).map((k) => `if.${k}`),
        ...Object.keys(TRIGGER_REGISTRY).map((k) => `on.${k}`),
    ];

    expect(all.filter((k) => !crawled.has(k))).toEqual([]);
});

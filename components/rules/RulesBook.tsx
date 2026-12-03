'use client';

import {
    type ComponentType,
    type FormEvent,
    type ReactNode,
    useMemo,
} from 'react';

import { DefaultAttacksSection } from './sections/DefaultAttacksSection';
import { EncountersSection } from './sections/EncountersSection';
import { ItemsSection } from './sections/ItemsSection';
import { OutOfCombatSection } from './sections/OutOfCombatSection';
import { SpellIngredientsSection } from './sections/SpellIngredientsSection';
import { SystemSection } from './sections/SystemSection';
import { useMechanicText } from './mechanic-text';
import { RulesChangesContext } from './RulesChanges';
import { RulesHeaderChips, type SystemChip } from './RulesChips';
import { RulesPathsProvider } from './RulesPaths';
import { RulesRail } from './RulesRail';
import { RulesSide } from './RulesSide';
import { RulesTocFilter } from './RulesTocFilter';
import { useRulesSection } from './useRulesSection';

import { useRevealInvalidTab } from '@/components/hud/form';
import { HudPage, HudPageHeader, HudSplit } from '@/components/hud/page';
import { systemUiOf } from '@/components/systems';
import type { RulesSectionProps } from '@/components/systems/types';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import {
    type RulesFormState,
    useCampaignModules,
    type useRulesForm,
} from '@/lib/hooks/campaigns';
import { useSearch } from '@/lib/hooks/common';
import { ruleSystemLabelKey } from '@/lib/i18n/system-scope';
import { useTranslator } from '@/lib/i18n/use-translator';
import { cn } from '@/lib/utils';
import type { MechanicKey } from '@/lib/utils/rules';
import { groupSectionKeys } from '@/lib/utils/rules/section-groups';
import { sectionsOfComposition } from '@/lib/utils/rules/section-registry';
import { rulePaths } from '@/lib/utils/rules/sections';
import { composition } from '@/lib/utils/rules/systems/catalog';

const FORM_ID = 'campaign-rules-form';

const CORE_EDITORS: Partial<
    Record<MechanicKey, ComponentType<RulesSectionProps>>
> = {
    defaultAttacks: DefaultAttacksSection,
    outOfCombat: OutOfCombatSection,
    encounters: EncountersSection,
    items: ItemsSection,
    spellIngredients: SpellIngredientsSection,
} satisfies Partial<Record<MechanicKey, ComponentType<RulesSectionProps>>>;

export function RulesBook({
    campaignId,
    title,
    rules,
    form,
    readOnly,
}: {
    campaignId: string;
    title: ReactNode;
    rules: ReturnType<typeof useRulesForm>;
    form: RulesFormState;
    readOnly: boolean;
}) {
    const t = useTranslator('rules');

    const tc = useTranslator('common');

    const tTerms = useTranslator('gameTerms');

    const text = useMechanicText();

    const modules = useCampaignModules(campaignId);

    const { save, reset, isSaving, isDirty, systemLocked, dirtyKeys } = rules;

    const ui = systemUiOf(form.data.system.key, form.data.system.modules);

    const active = sectionsOfComposition(composition(form.data.system));

    const editors = { ...CORE_EDITORS, ...ui.rulesSections };

    const mechanicKeys = (Object.keys(active) as MechanicKey[]).filter(
        (key) => active[key].mechanic && editors[key]
    );

    const mechanicKey = mechanicKeys.join(',');

    const keys = useMemo(
        () => ['system', ...(mechanicKey ? mechanicKey.split(',') : [])],
        [mechanicKey]
    );

    const { section, setSection } = useRulesSection(keys);

    const tab = section ?? 'system';

    const labelOf = (key: string) =>
        key === 'system' ? t('system.label') : text(key, 'label');

    const search = useSearch(keys, (key) => [
        labelOf(key),
        key === 'system' ? t('system.description') : text(key, 'description'),
    ]);

    const shown = new Set(search.items);

    const dirty = new Set<string>(dirtyKeys);

    const dot = (
        <span
            role="img"
            aria-label={t('page.changed')}
            className="size-2 rounded-full bg-hud-accent"
        />
    );

    const guard = (node: ReactNode) =>
        readOnly ? (
            <fieldset disabled className="contents">
                {node}
            </fieldset>
        ) : (
            node
        );

    const tabs = groupSectionKeys(keys, active).flatMap(
        ({ group, keys: inGroup }) =>
            inGroup.map((key) => ({
                id: key,
                label: labelOf(key),
                group: t(`page.groups.${group}`),
                badge: dirty.has(key) ? dot : undefined,
                hidden: search.isActive && !shown.has(key),
            }))
    );

    const panelOf = (key: string) => {
        const Section = editors[key as MechanicKey];

        return guard(
            key === 'system' ? (
                <SystemSection
                    form={form}
                    locked={systemLocked}
                    modules={modules}
                    dirty={isDirty}
                />
            ) : (
                Section && <Section form={form} />
            )
        );
    };

    const chips: SystemChip[] = [
        {
            key: 'system',
            label: tTerms(ruleSystemLabelKey(form.data.system.key)),
            tone: 'accent',
        },
        ...modules.toggles
            .filter((toggle) => toggle.active)
            .map((toggle) => ({
                key: toggle.id,
                label: tTerms(`module.${toggle.id}.name`),
                tone: 'meta' as const,
            })),
    ];

    const pathsValue = {
        paths: new Set(rulePaths(active)),
        items: ui.rulesItems ?? {},
    };

    const onSubmit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        if (!readOnly) void save();
    };

    const resetSection = (key: string) =>
        rules.resetKey(key as keyof typeof form.data);

    const onInvalid = useRevealInvalidTab(tab, setSection);

    return (
        <RulesChangesContext.Provider value={{ dirty, reset: resetSection }}>
            <RulesPathsProvider value={pathsValue}>
                <HudPage width="page">
                    <HudPageHeader
                        title={title}
                        actions={
                            <RulesTocFilter
                                value={search.query.value}
                                onChange={search.query.set}
                            />
                        }
                    >
                        <RulesHeaderChips chips={chips} />
                    </HudPageHeader>
                    <Tabs value={tab} onValueChange={setSection}>
                        <HudSplit
                            rail={
                                <RulesRail
                                    tabs={tabs}
                                    sectionOpen={section !== null}
                                />
                            }
                            aside={{
                                title: t('page.aside.changed'),
                                width: 'sm',
                                mobile: 'stack',
                                content: (
                                    <RulesSide
                                        changed={dirtyKeys as string[]}
                                        reset={resetSection}
                                        actions={
                                            readOnly
                                                ? undefined
                                                : {
                                                      formId: FORM_ID,
                                                      canSave: isDirty,
                                                      isSaving,
                                                      onCancel: reset,
                                                  }
                                        }
                                    />
                                ),
                            }}
                        >
                            {readOnly && (
                                <p
                                    role="status"
                                    className="mb-3 rounded-xl border border-hud-rule px-4 py-2 text-sm text-hud-muted"
                                >
                                    {t('page.demoReadOnly')}
                                </p>
                            )}
                            {section && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="mb-2 lg:hidden"
                                    onClick={() => setSection(null)}
                                >
                                    {`‹ ${tc('actions.back')}`}
                                </Button>
                            )}
                            <form
                                id={FORM_ID}
                                className={cn(
                                    'hud-form',
                                    !section && 'max-lg:hidden'
                                )}
                                onSubmit={onSubmit}
                                onInvalidCapture={onInvalid}
                            >
                                <div className="[container-type:inline-size] min-w-0">
                                    {keys.map((key) => (
                                        <TabsContent
                                            key={key}
                                            value={key}
                                            data-tab-id={key}
                                            forceMount
                                            className="mt-0 py-1 data-[state=inactive]:hidden"
                                        >
                                            {panelOf(key)}
                                        </TabsContent>
                                    ))}
                                </div>
                            </form>
                        </HudSplit>
                    </Tabs>
                </HudPage>
            </RulesPathsProvider>
        </RulesChangesContext.Provider>
    );
}

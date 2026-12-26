'use client';

import { type FormEvent, type ReactNode, useMemo } from 'react';

import { SystemSection } from './sections/SystemSection';
import { CORE_EDITORS } from './editors';
import { useMechanicText } from './mechanic-text';
import { RulesChangesContext } from './RulesChanges';
import { RulesHeaderChips } from './RulesChips';
import { RulesPathsProvider, rulesSlotsOf } from './RulesPaths';
import { RulesRail } from './RulesRail';
import { RulesSide } from './RulesSide';
import { RulesTocFilter } from './RulesTocFilter';
import { useRulesSection } from './useRulesSection';
import { useSystemChips } from './useSystemChips';

import { useRevealInvalidTab } from '@/components/hud/form';
import { HudPage, HudPageHeader, HudSplit } from '@/components/hud/page';
import { systemUiOf } from '@/components/systems';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import {
    type RulesFormState,
} from '@/lib/hooks/campaigns';
import { useSearch } from '@/lib/hooks/common';
import { type useRulesForm } from '@/lib/hooks/rules-form';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { cn } from '@/lib/utils';
import type { MechanicKey } from '@/lib/utils/rules';
import { groupSectionKeys } from '@/lib/utils/rules/builder/section-groups';
import { sectionsOfComposition } from '@/lib/utils/rules/section-registry';
import { rulePaths } from '@/lib/utils/rules/sections';
import { composition } from '@/lib/utils/rules/systems/catalog';

const FORM_ID = 'campaign-rules-form';

function ChangedDot({ label }: { label: string }) {
    return (
        <span
            role="img"
            aria-label={label}
            className="size-2 rounded-full bg-hud-accent"
        />
    );
}

export function RulesBook({
    campaignId,
    title,
    rules,
    form,
}: {
    campaignId: string;
    title: ReactNode;
    rules: ReturnType<typeof useRulesForm>;
    form: RulesFormState;
}) {
    const t = useTranslator('rules');

    const tb = useTranslator('rulesBuilder');

    const tc = useTranslator('common');

    const text = useMechanicText();

    const { chips, modules } = useSystemChips(
        campaignId,
        form.data.system.key
    );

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

    const tabs = groupSectionKeys(keys, active).flatMap(
        ({ group, keys: inGroup }) =>
            inGroup.map((key) => ({
                id: key,
                label: labelOf(key),
                group: tb(`groups.${group}`),
                badge: dirty.has(key) ? (
                    <ChangedDot label={tb('page.changed')} />
                ) : undefined,
                hidden: search.isActive && !shown.has(key),
            }))
    );

    const panelOf = (key: string) => {
        const Section = editors[key as MechanicKey];

        return key === 'system' ? (
            <SystemSection
                form={form}
                locked={systemLocked}
                modules={modules}
                dirty={isDirty}
            />
        ) : (
            Section && <Section form={form} />
        );
    };

    const pathsValue = {
        paths: new Set(rulePaths(active)),
        ...rulesSlotsOf(ui),
    };

    const onSubmit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        void save();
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
                                title: tb('page.aside.changed'),
                                width: 'sm',
                                mobile: 'stack',
                                content: (
                                    <RulesSide
                                        changed={dirtyKeys as string[]}
                                        reset={resetSection}
                                        actions={{
                                            formId: FORM_ID,
                                            canSave: isDirty,
                                            isSaving,
                                            isInvalid: rules.isInvalid,
                                            onCancel: reset,
                                        }}
                                    />
                                ),
                            }}
                        >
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

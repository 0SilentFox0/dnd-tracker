'use client';

import { type ReactNode, useState } from 'react';
import dynamic from 'next/dynamic';

import { CORE_EDITORS } from '../editors';
import { useMechanicText } from '../mechanic-text';
import { RulesChangesContext } from '../RulesChanges';
import { RulesPathsProvider, rulesSlotsOf } from '../RulesPaths';
import { BuilderContext, type RulesBuilder } from './builder-context';

import { ErrorState } from '@/components/common/states';
import { RulesRouteSkeleton } from '@/components/rules/skeleton/RulesRouteSkeleton';
import { systemUiOf } from '@/components/systems';
import { type RulesFormState, useRulesForm } from '@/lib/hooks/rules-form';
import type {
    EnemyChoice,
    EnemyChoiceState,
} from '@/lib/hooks/rules-simulation';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import type { MechanicKey } from '@/lib/utils/rules';
import { buildGroupViews } from '@/lib/utils/rules/builder/group-view';
import {
    LORE_KEY,
    LORE_SECTION,
} from '@/lib/utils/rules/builder/lore-entry';
import {
    MODULES_KEY,
    MODULES_SECTION,
} from '@/lib/utils/rules/builder/modules-entry';
import { sectionsOfComposition } from '@/lib/utils/rules/section-registry';
import { rulePaths } from '@/lib/utils/rules/sections';
import {
    composition,
    moduleToggles,
} from '@/lib/utils/rules/systems/catalog';

// `loading` gives it a Suspense boundary of its own, else the whole page hides
const ConversionDialog = dynamic(
    () => import('../magic/ConversionDialog').then((m) => m.ConversionDialog),
    { loading: () => null }
);

/** One draft for the dashboard and every group page: it lives in the layout, so navigating keeps unsaved changes */
export function RulesBuilderProvider({
    campaignId,
    children,
}: {
    campaignId: string;
    children: ReactNode;
}) {
    const text = useMechanicText();

    const t = useTranslator('rules');

    const [enemies, setEnemies] = useState<EnemyChoice>({
        source: 'auto',
        battleId: '',
        picks: [],
    });

    const rules = useRulesForm(campaignId, {
        keeps: (url) =>
            url.pathname.startsWith(`/campaigns/${campaignId}/dm/rules`),
        labelOf: (key) =>
            key === 'system' ? t('system.label') : text(key, 'label'),
    });

    if (rules.loadError)
        return <ErrorState error={rules.loadError} onRetry={rules.reload} />;

    if (rules.isLoading || !rules.form) return <RulesRouteSkeleton />;

    return (
        <Loaded
            campaignId={campaignId}
            rules={rules}
            form={rules.form}
            enemyChoice={{ value: enemies, set: setEnemies }}
        >
            {children}
        </Loaded>
    );
}

function Loaded({
    campaignId,
    rules,
    form,
    enemyChoice,
    children,
}: {
    campaignId: string;
    rules: ReturnType<typeof useRulesForm>;
    form: RulesFormState;
    enemyChoice: EnemyChoiceState;
    children: ReactNode;
}) {
    const t = useTranslator('rules');

    const tb = useTranslator('rulesBuilder');

    const text = useMechanicText();

    const { system } = form.data;

    const ui = systemUiOf(system.key, system.modules);

    const sections = sectionsOfComposition(composition(system));

    const hasModules = moduleToggles(system).length > 0;

    const active = {
        ...sections,
        [LORE_KEY]: LORE_SECTION,
        ...(hasModules ? { [MODULES_KEY]: MODULES_SECTION } : {}),
    };

    const editors: RulesBuilder['editors'] = {
        ...CORE_EDITORS,
        ...ui.rulesSections,
    };

    const views = buildGroupViews(
        [
            'system',
            LORE_KEY,
            ...(Object.keys(sections) as MechanicKey[]).filter(
                (key) => sections[key].mechanic && editors[key]
            ),
            ...(hasModules ? [MODULES_KEY] : []),
        ],
        active
    );

    const ownText = (key: string, part: 'label' | 'description') => {
        if (key === 'system') return t(`system.${part}`);

        if (key === LORE_KEY)
            return tb(part === 'label' ? 'lore.title' : 'lore.description');

        if (key === MODULES_KEY)
            return part === 'label'
                ? t('system.modules.title')
                : t('system.modules.description');

        return text(key, part);
    };

    const labelOf = (key: string) => ownText(key, 'label');

    const value: RulesBuilder = {
        campaignId,
        enemyChoice,
        rules,
        form,
        active,
        editors,
        views,
        dirty: new Set<string>(rules.dirtyKeys),
        labelOf,
        descriptionOf: (key) => ownText(key, 'description'),
        hrefOf: (group, subgroup) =>
            `/campaigns/${campaignId}/dm/rules/${group}${
                subgroup ? `?section=${encodeURIComponent(subgroup)}` : ''
            }`,
    };

    return (
        <BuilderContext.Provider value={value}>
            <RulesChangesContext.Provider
                value={{
                    dirty: value.dirty,
                    reset: (key) =>
                        rules.resetKey(key as keyof typeof form.data),
                }}
            >
                <RulesPathsProvider
                    value={{
                        paths: new Set(rulePaths(active)),
                        ...rulesSlotsOf(ui),
                    }}
                >
                    {children}
                    {rules.conversion.data && (
                        <ConversionDialog request={rules.conversion} />
                    )}
                </RulesPathsProvider>
            </RulesChangesContext.Provider>
        </BuilderContext.Provider>
    );
}

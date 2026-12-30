'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { RulesTocFilter } from '../RulesTocFilter';
import { useRulesBuilder } from './builder-context';
import { RULES_PAGE_CLASS } from './frame';
import { GroupCard } from './GroupCard';
import { LazyConflictSummary } from './LazyConflictSummary';
import { RulesUnsavedStrip } from './RulesSaveBar';
import { SimulatorButton } from './SimulatorButton';

import { ART_TITLE_CLASS } from '@/components/hud/art-card-classes';
import { HudPage } from '@/components/hud/page';
import { RulesHistoryDialog } from '@/components/rules/history/RulesHistoryDialog';
import { LazyPresetMenu } from '@/components/rules/presets/LazyPresetMenu';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { RulesGroup } from '@/lib/utils/rules/builder/groups';

const RulesSearchResults = dynamic(() =>
    import('./RulesSearchResults').then((m) => m.RulesSearchResults)
);

/** Groups drawn as a slim card without art */
const isWide = (group: RulesGroup) =>
    group === 'modules' || group === 'mechanics' || group === 'advanced';

export function RulesDashboard() {
    const t = useTranslations('rulesBuilder');

    const tRules = useTranslations('rules');

    const { campaignId, rules, views, labelOf } = useRulesBuilder();

    const [query, setQuery] = useState('');

    return (
        <HudPage width="wide" className={RULES_PAGE_CLASS}>
            <header className="flex flex-col gap-4 md:flex-row md:flex-wrap md:items-center md:justify-between">
                <div className="min-w-0">
                    <h1 className={cn(ART_TITLE_CLASS, 'text-4xl')}>
                        {t('page.title')}
                    </h1>
                    <p className="mt-1 text-lg text-hud-muted">
                        {t('builder.subtitle')}
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                    <RulesTocFilter value={query} onChange={setQuery} />
                    <RulesHistoryDialog
                        campaignId={campaignId}
                        isDirty={rules.isDirty}
                        labelOf={labelOf}
                        onRestored={rules.reset}
                    />
                    <SimulatorButton />
                    <Button asChild variant="outline">
                        <Link href={`/campaigns/${campaignId}/rules`}>
                            {tRules('ruleBook.playerView')}
                        </Link>
                    </Button>
                    <Button asChild variant="outline">
                        <Link href={`/campaigns/${campaignId}/dm/interface`}>
                            {t('builder.battleInterface')}
                        </Link>
                    </Button>
                    <LazyPresetMenu />
                </div>
            </header>
            <RulesUnsavedStrip />
            <LazyConflictSummary />
            {query.trim() ? (
                <RulesSearchResults query={query} />
            ) : (
                <div className="space-y-4" data-slot="rules-groups">
                    <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {views
                            .filter(({ group }) => !isWide(group))
                            .map((view) => (
                                <li key={view.group}>
                                    <GroupCard view={view} />
                                </li>
                            ))}
                    </ul>
                    <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        {views
                            .filter(
                                ({ group }) =>
                                    isWide(group) && group !== 'advanced'
                            )
                            .map((view) => (
                                <li key={view.group}>
                                    <GroupCard view={view} wide />
                                </li>
                            ))}
                    </ul>
                    {views
                        .filter(({ group }) => group === 'advanced')
                        .map((view) => (
                            <GroupCard key={view.group} view={view} wide />
                        ))}
                </div>
            )}
        </HudPage>
    );
}

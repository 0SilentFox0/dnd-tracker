'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ChevronDown } from 'lucide-react';

import { RulesTocFilter } from '../RulesTocFilter';
import { useRulesBuilder } from './builder-context';
import {
    RULES_FRAME_CLASS,
    RULES_PAGE_CLASS,
    RULES_TITLE_CLASS,
} from './frame';
import { GroupCard } from './GroupCard';
import { RulesUnsavedStrip } from './RulesSaveBar';

import { HudPage } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { cn } from '@/lib/utils';
import type { RulesGroup } from '@/lib/utils/rules/builder/groups';
import {
    buildRulesIndex,
    searchRules,
} from '@/lib/utils/rules/builder/search-index';
import { READY_MECHANICS } from '@/lib/utils/rules/mechanics/ready/catalog';
import { READY_MECHANIC_IDS } from '@/lib/utils/rules/mechanics/ready/ids';

/** Groups drawn as a slim card without art */
const isWide = (group: RulesGroup) =>
    group === 'modules' || group === 'mechanics' || group === 'advanced';

export function RulesDashboard() {
    const t = useTranslations('rulesBuilder');

    const tReady = useTranslations('rules.readyMechanics');

    const tTerms = useTranslator('gameTerms');

    const { active, views, labelOf, descriptionOf, hrefOf } = useRulesBuilder();

    const [query, setQuery] = useState('');

    const results = query.trim()
        ? searchRules(
              buildRulesIndex(
                  active,
                  views.flatMap((view) =>
                      view.subgroups.flatMap((sub) => sub.sectionKeys)
                  ),
                  (key, part) =>
                      part === 'label' ? labelOf(key) : descriptionOf(key),
                  // ready mechanics are found by their names and by the module they replace
                  (key) =>
                      key === 'customMechanics'
                          ? READY_MECHANIC_IDS.flatMap((id) => [
                                tReady(`${id}.name`),
                                tReady(`${id}.description`),
                                tTerms(
                                    `module.${READY_MECHANICS[id].replaces}.name`
                                ),
                            ]).join(' ')
                          : undefined
              ),
              query
          )
        : null;

    return (
        <HudPage width="wide" className={RULES_PAGE_CLASS}>
            <header className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div className="min-w-0">
                    <h1 className={cn(RULES_TITLE_CLASS, 'text-4xl')}>
                        {t('page.title')}
                    </h1>
                    <p className="mt-1 text-lg text-hud-muted">
                        {t('builder.subtitle')}
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <RulesTocFilter value={query} onChange={setQuery} />
                    <Button type="button" variant="outline" disabled>
                        {t('builder.presets')}
                        <ChevronDown aria-hidden />
                    </Button>
                </div>
            </header>
            <RulesUnsavedStrip />
            {results ? (
                results.length === 0 ? (
                    <p className="py-6 text-center text-hud-muted">
                        {t('builder.noResults')}
                    </p>
                ) : (
                    <ul
                        className={cn(
                            RULES_FRAME_CLASS,
                            'divide-y divide-hud-edge'
                        )}
                        data-slot="rules-results"
                    >
                        {results.map((entry) => (
                            <li key={entry.key}>
                                <Link
                                    href={hrefOf(entry.group, entry.subgroup)}
                                    className="block px-4 py-3 hover:bg-hud-panel-2"
                                >
                                    <span className="flex flex-wrap items-baseline gap-x-3">
                                        <span
                                            className={cn(
                                                RULES_TITLE_CLASS,
                                                'text-lg'
                                            )}
                                        >
                                            {entry.label}
                                        </span>
                                        <span className="text-xs text-hud-muted">
                                            {t(`groups.${entry.group}`)}
                                        </span>
                                    </span>
                                    <span className="line-clamp-2 text-base text-hud-muted">
                                        {entry.description}
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                )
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

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { RulesHeaderChips } from '../RulesChips';
import { RulesTocFilter } from '../RulesTocFilter';
import { useSystemChips } from '../useSystemChips';
import { useRulesBuilder } from './builder-context';
import { GroupCard } from './GroupCard';

import { HudPage, HudPageHeader } from '@/components/hud/page';
import { buildRulesIndex, searchRules } from '@/lib/utils/rules/search-index';

export function RulesDashboard() {
    const t = useTranslations('rules');

    const { campaignId, form, active, views, labelOf, descriptionOf, hrefOf } =
        useRulesBuilder();

    const { chips } = useSystemChips(campaignId, form.data.system.key);

    const [query, setQuery] = useState('');

    const results = query.trim()
        ? searchRules(
              buildRulesIndex(
                  active,
                  views.flatMap((view) =>
                      view.subgroups.flatMap((sub) => sub.sectionKeys)
                  ),
                  (key, part) =>
                      part === 'label' ? labelOf(key) : descriptionOf(key)
              ),
              query
          )
        : null;

    return (
        <HudPage width="page">
            <HudPageHeader
                title={t('page.title')}
                actions={<RulesTocFilter value={query} onChange={setQuery} />}
            >
                <p className="text-sm text-hud-muted">
                    {t('builder.subtitle')}
                </p>
                <RulesHeaderChips chips={chips} />
            </HudPageHeader>
            {results ? (
                results.length === 0 ? (
                    <p className="py-6 text-center text-hud-muted">
                        {t('builder.noResults')}
                    </p>
                ) : (
                    <ul
                        className="ds-panel divide-y divide-hud-edge"
                        data-slot="rules-results"
                    >
                        {results.map((entry) => (
                            <li key={entry.key}>
                                <Link
                                    href={hrefOf(entry.group, entry.subgroup)}
                                    className="block px-4 py-3 hover:bg-hud-panel-2"
                                >
                                    <span className="flex flex-wrap items-baseline gap-x-3">
                                        <span className="hud-sc text-base text-hud-ink">
                                            {entry.label}
                                        </span>
                                        <span className="text-xs text-hud-muted">
                                            {t(`groups.${entry.group}`)}
                                        </span>
                                    </span>
                                    <span className="line-clamp-2 text-sm text-hud-muted">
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
                            .filter(({ group }) => group !== 'advanced')
                            .map((view) => (
                                <li key={view.group}>
                                    <GroupCard view={view} />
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

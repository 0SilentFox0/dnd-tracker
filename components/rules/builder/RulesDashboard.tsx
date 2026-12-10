'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { RulesHeaderChips } from '../RulesChips';
import { RulesTocFilter } from '../RulesTocFilter';
import { useSystemChips } from '../useSystemChips';
import { useRulesBuilder } from './builder-context';
import { GROUP_ICONS } from './group-icons';
import { RuleGroupArt } from './RuleGroupArt';

import { HudPage, HudPageHeader, HudPill } from '@/components/hud/page';
import { sectionLocation } from '@/lib/utils/rules/group-view';
import { buildRulesIndex, searchRules } from '@/lib/utils/rules/search-index';

export function RulesDashboard() {
    const t = useTranslations('rules');

    const { campaignId, form, active, views, dirty, labelOf, descriptionOf, hrefOf } =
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

    const changedIn = (group: string) =>
        [...dirty].filter(
            (key) => sectionLocation(key, active).group === group
        ).length;

    return (
        <HudPage width="page">
            <HudPageHeader
                title={t('page.title')}
                actions={<RulesTocFilter value={query} onChange={setQuery} />}
            >
                <RulesHeaderChips chips={chips} />
            </HudPageHeader>
            {results ? (
                results.length === 0 ? (
                    <p className="py-6 text-center text-hud-muted">
                        {t('builder.noResults')}
                    </p>
                ) : (
                    <ul className="ds-panel divide-y divide-hud-edge" data-slot="rules-results">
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
                <ul
                    data-slot="rules-groups"
                    className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
                >
                    {views.map(({ group, ruleCount }) => {
                        const Icon = GROUP_ICONS[group];

                        const changed = changedIn(group);

                        return (
                            <li key={group}>
                                <Link
                                    href={hrefOf(group)}
                                    className="ds-interactive block overflow-hidden rounded-xl shadow-[inset_0_0_0_1px_var(--color-hud-edge)] hover:shadow-[inset_0_0_0_1px_var(--color-hud-muted)]"
                                >
                                    <RuleGroupArt group={group} variant="card" className="aspect-[16/9]">
                                        <Icon
                                            aria-hidden
                                            className="absolute top-3 left-3 size-7 text-hud-ink"
                                        />
                                    </RuleGroupArt>
                                    <span className="flex items-center justify-between gap-2 p-3">
                                        <span className="min-w-0">
                                            <span className="hud-sc block truncate text-lg text-hud-ink">
                                                {t(`groups.${group}`)}
                                            </span>
                                            {ruleCount > 0 && (
                                                <span className="text-xs text-hud-muted">
                                                    {t('builder.count', {
                                                        count: ruleCount,
                                                    })}
                                                </span>
                                            )}
                                        </span>
                                        {changed > 0 && (
                                            <HudPill>
                                                {t('builder.changed', {
                                                    count: changed,
                                                })}
                                            </HudPill>
                                        )}
                                    </span>
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            )}
        </HudPage>
    );
}

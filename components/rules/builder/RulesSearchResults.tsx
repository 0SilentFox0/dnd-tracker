'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { useRulesBuilder } from './builder-context';
import { RULES_FRAME_CLASS, RULES_TITLE_CLASS } from './frame';

import { useTranslator } from '@/lib/i18n/react/use-translator';
import { cn } from '@/lib/utils';
import {
    buildRulesIndex,
    searchRules,
} from '@/lib/utils/rules/builder/search-index';
import { READY_MECHANICS } from '@/lib/utils/rules/mechanics/ready/catalog';
import { READY_MECHANIC_IDS } from '@/lib/utils/rules/mechanics/ready/ids';

export function RulesSearchResults({ query }: { query: string }) {
    const t = useTranslations('rulesBuilder');

    const tReady = useTranslations('rules.readyMechanics');

    const tTerms = useTranslator('gameTerms');

    const { active, views, labelOf, descriptionOf, hrefOf } = useRulesBuilder();

    // ready mechanics are found by their names and by the module they replace
    const keywordsOf = (key: string) =>
        key === 'customMechanics'
            ? READY_MECHANIC_IDS.flatMap((id) => [
                  tReady(`${id}.name`),
                  tReady(`${id}.description`),
                  tTerms(`module.${READY_MECHANICS[id].replaces}.name`),
              ]).join(' ')
            : undefined;

    const results = searchRules(
        buildRulesIndex(
            active,
            views.flatMap((view) =>
                view.subgroups.flatMap((sub) => sub.sectionKeys)
            ),
            (key, part) =>
                part === 'label' ? labelOf(key) : descriptionOf(key),
            keywordsOf
        ),
        query
    );

    if (results.length === 0)
        return (
            <p className="py-6 text-center text-hud-muted">
                {t('builder.noResults')}
            </p>
        );

    return (
        <ul
            className={cn(RULES_FRAME_CLASS, 'divide-y divide-hud-edge')}
            data-slot="rules-results"
        >
            {results.map((entry) => (
                <li key={entry.key}>
                    <Link
                        href={hrefOf(entry.group, entry.subgroup)}
                        className="block px-4 py-3 hover:bg-hud-panel-2"
                    >
                        <span className="flex flex-wrap items-baseline gap-x-3">
                            <span className={cn(RULES_TITLE_CLASS, 'text-lg')}>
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
    );
}

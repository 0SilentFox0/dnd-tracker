'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { useRulesBuilder } from './builder-context';
import { InterfaceTile, useInterfaceTileText } from './InterfaceTile';

import { ART_FRAME_CLASS, ART_TITLE_CLASS } from '@/components/hud/art-card-classes';
import { useText } from '@/lib/i18n/react/use-text';
import { cn } from '@/lib/utils';
import {
    buildRulesIndex,
    scaleSearchEntries,
    searchRules,
} from '@/lib/utils/rules/builder/search-index';
import { READY_MECHANIC_IDS } from '@/lib/utils/rules/mechanics/ready/ids';
import { readyScaleNameRef, scaleLabel } from '@/lib/utils/rules/scales/label';
import { offeredReadyScales } from '@/lib/utils/rules/scales/ready/section';

export function RulesSearchResults({ query }: { query: string }) {
    const t = useTranslations('rulesBuilder');

    const tReady = useTranslations('rules.readyMechanics');

    const text = useText();

    const tile = useInterfaceTileText();

    const { form, active, views, labelOf, descriptionOf, hrefOf } =
        useRulesBuilder();

    // ready mechanics are found by their names, not only by the section's label
    const keywordsOf = (key: string) =>
        key === 'customMechanics'
            ? READY_MECHANIC_IDS.flatMap((id) => [
                  tReady(`${id}.name`),
                  tReady(`${id}.description`),
              ]).join(' ')
            : undefined;

    const index = buildRulesIndex(
        active,
        views.flatMap((view) =>
            view.subgroups.flatMap((sub) => sub.sectionKeys)
        ),
        (key, part) => (part === 'label' ? labelOf(key) : descriptionOf(key)),
        keywordsOf
    );

    // the Scales tab lists the campaign's scales and the ready ones it can add
    const scales = [
        ...form.data.scales.list,
        ...offeredReadyScales(form.data),
    ].map((scale) => ({
        id: scale.id,
        label: text(scaleLabel(scale)),
        keywords: scale.ready && text(readyScaleNameRef(scale.ready)),
    }));

    const results = searchRules(
        [
            ...index,
            ...scaleSearchEntries(index, scales, t('scales.tabs.scales')),
        ],
        query
    );

    const screens = Object.values(tile.screens);

    const hasTile =
        searchRules(
            [
                {
                    label: tile.title,
                    description: tile.hint,
                    keywords: screens
                        .flatMap(({ name, line }) => [name, line])
                        .join(' '),
                },
            ],
            query
        ).length > 0;

    if (results.length === 0 && hasTile) return <InterfaceTile />;

    if (results.length === 0)
        return (
            <p className="py-6 text-center text-hud-muted">
                {t('builder.noResults')}
            </p>
        );

    return (
        <div className="space-y-4">
            {hasTile && <InterfaceTile />}
            <ul
                className={cn(ART_FRAME_CLASS, 'divide-y divide-hud-edge')}
                data-slot="rules-results"
            >
                {results.map((entry) => (
                    <li key={entry.key}>
                        <Link
                            href={`${hrefOf(entry.group, entry.subgroup)}${entry.tab ? `&tab=${entry.tab}` : ''}`}
                            className="block px-4 py-3 hover:bg-hud-panel-2"
                        >
                            <span className="flex flex-wrap items-baseline gap-x-3">
                                <span className={cn(ART_TITLE_CLASS, 'text-lg')}>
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
        </div>
    );
}

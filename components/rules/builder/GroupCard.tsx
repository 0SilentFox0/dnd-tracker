'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ChevronRight } from 'lucide-react';

import { useRulesBuilder } from './builder-context';
import { GROUP_ICONS } from './group-icons';
import { RuleGroupArt } from './RuleGroupArt';

import { HudPill } from '@/components/hud/page';
import { cn } from '@/lib/utils';
import { type GroupView, sectionLocation } from '@/lib/utils/rules/group-view';

export function GroupCard({ view, wide }: { view: GroupView; wide?: boolean }) {
    const t = useTranslations('rules');

    const { active, dirty, labelOf, hrefOf } = useRulesBuilder();

    const { group, subgroups, ruleCount } = view;

    const Icon = GROUP_ICONS[group];

    const changed = [...dirty].filter(
        (key) => sectionLocation(key, active).group === group
    ).length;

    const summary = subgroups
        .map((sub) => labelOf(sub.sectionKeys[0] ?? sub.id))
        .join(' · ');

    return (
        <Link
            href={hrefOf(group)}
            className={cn(
                'ds-interactive group relative isolate block overflow-hidden rounded-xl shadow-[inset_0_0_0_1px_var(--color-hud-edge)] hover:shadow-[inset_0_0_0_1px_var(--color-hud-muted)]',
                wide ? 'min-h-28' : 'min-h-56'
            )}
        >
            <RuleGroupArt
                group={group}
                variant="card"
                className="absolute inset-0 -z-10 aspect-auto"
            />
            <span
                aria-hidden
                className="absolute inset-0 -z-10 bg-gradient-to-r from-black/85 via-black/25 to-transparent"
            />
            <span
                className={cn(
                    'flex h-full flex-col justify-between gap-3 p-4',
                    wide && 'flex-row items-center'
                )}
            >
                <span className="max-w-[85%] min-w-0 space-y-1">
                    <span className="hud-sc flex items-center gap-2 text-xl text-hud-ink">
                        <Icon aria-hidden className="size-5 shrink-0" />
                        <span>{t(`groups.${group}`)}</span>
                    </span>
                    <span className="line-clamp-2 block text-sm text-hud-muted">
                        {summary}
                    </span>
                </span>
                <span className="flex items-center gap-2 self-end">
                    {changed > 0 && (
                        <HudPill>
                            {t('builder.changed', { count: changed })}
                        </HudPill>
                    )}
                    {ruleCount > 0 && (
                        <HudPill>
                            {t('builder.count', { count: ruleCount })}
                        </HudPill>
                    )}
                    <ChevronRight
                        aria-hidden
                        className="size-4 text-hud-muted transition-transform group-hover:translate-x-0.5"
                    />
                </span>
            </span>
        </Link>
    );
}

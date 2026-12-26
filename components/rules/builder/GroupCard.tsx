'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ChevronRight } from 'lucide-react';

import { useRulesBuilder } from './builder-context';
import { RULES_FRAME_CLASS, RULES_TITLE_CLASS } from './frame';
import { GROUP_ICONS } from './group-icons';
import { RuleGroupArt } from './RuleGroupArt';

import { HudPill } from '@/components/hud/page';
import { cn } from '@/lib/utils';
import {
    type GroupView,
    sectionLocation,
} from '@/lib/utils/rules/builder/group-view';

export function GroupCard({ view, wide }: { view: GroupView; wide?: boolean }) {
    const t = useTranslations('rulesBuilder');

    const { active, dirty, hrefOf } = useRulesBuilder();

    const { group, ruleCount } = view;

    const Icon = GROUP_ICONS[group];

    const changed = [...dirty].filter(
        (key) => sectionLocation(key, active).group === group
    ).length;

    const pills = (
        <span className="flex shrink-0 items-center gap-2">
            {changed > 0 && (
                <HudPill tone="accent">
                    {t('builder.changed', { count: changed })}
                </HudPill>
            )}
            {!wide && ruleCount > 0 && (
                <HudPill className="rounded-full">
                    {t('builder.count', { count: ruleCount })}
                </HudPill>
            )}
            <ChevronRight
                aria-hidden
                className="size-4 text-hud-muted transition-transform group-hover:translate-x-0.5 group-hover:text-hud-ink"
            />
        </span>
    );

    return (
        <Link
            href={hrefOf(group)}
            data-group={group}
            className={cn(
                RULES_FRAME_CLASS,
                'ds-interactive group flex h-full transition-colors hover:border-hud-accent/60',
                wide && 'items-center gap-4 px-4 py-3'
            )}
        >
            {wide ? (
                <span className="grid size-11 shrink-0 place-items-center rounded-full border border-hud-accent/40 text-hud-accent-fg">
                    <Icon aria-hidden className="size-6" />
                </span>
            ) : (
                <>
                    <RuleGroupArt group={group} className="w-[46%]" />
                    {/* a minimum height that, unlike aspect-ratio, never squeezes the text */}
                    <span
                        aria-hidden
                        data-slot="rule-group-ratio"
                        className="w-0 shrink-0 pt-[44.444%]"
                    />
                </>
            )}
            <span
                className={cn(
                    'flex min-w-0 flex-1 flex-col',
                    wide ? 'gap-0.5' : 'ml-[38%] gap-1 py-4 pr-4'
                )}
            >
                <span
                    className={cn(
                        RULES_TITLE_CLASS,
                        'text-2xl leading-tight min-[1800px]:text-3xl'
                    )}
                >
                    {t(`groups.${group}`)}
                </span>
                <span
                    className={cn(
                        'text-base text-hud-muted min-[1800px]:text-lg',
                        !wide && 'line-clamp-2'
                    )}
                >
                    {t(`groups.${group}Hint`)}
                </span>
                {!wide && (
                    <span className="mt-auto self-end pt-1">{pills}</span>
                )}
            </span>
            {wide && pills}
        </Link>
    );
}

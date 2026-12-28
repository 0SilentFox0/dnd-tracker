'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { useRulesBuilder } from './builder-context';
import { GROUP_ICONS } from './group-icons';
import { RuleGroupArt } from './RuleGroupArt';

import {
    ART_CARD_CLASS,
    ART_CARD_HINT_CLASS,
    ART_CARD_TITLE_CLASS,
} from '@/components/hud/art-card-classes';
import { ArtCard, ArtCardFooter } from '@/components/hud/ArtCard';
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
        <ArtCardFooter>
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
        </ArtCardFooter>
    );

    const title = t(`groups.${group}`);

    const hint = t(`groups.${group}Hint`);

    if (!wide)
        return (
            <ArtCard
                href={hrefOf(group)}
                data-group={group}
                art={<RuleGroupArt group={group} className="w-[46%]" />}
                ratioSlot="rule-group-ratio"
                title={title}
                hint={hint}
                footer={pills}
            />
        );

    return (
        <Link
            href={hrefOf(group)}
            data-group={group}
            className={cn(ART_CARD_CLASS, 'items-center gap-4 px-4 py-3')}
        >
            <span className="grid size-11 shrink-0 place-items-center rounded-full border border-hud-accent/40 text-hud-accent-fg">
                <Icon aria-hidden className="size-6" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className={ART_CARD_TITLE_CLASS}>{title}</span>
                <span className={ART_CARD_HINT_CLASS}>{hint}</span>
            </span>
            {pills}
        </Link>
    );
}

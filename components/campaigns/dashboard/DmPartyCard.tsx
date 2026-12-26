'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Plus } from 'lucide-react';

import { OptimizedImage } from '@/components/common/entity/images/OptimizedImage';
import { HudSection } from '@/components/hud/form';
import { HudCard, HudPanel, HudPill } from '@/components/hud/page';
import { useHeroFigures } from '@/lib/hooks/campaigns';
import type { DmDashboardData } from '@/types/campaign/campaigns';

function PartyHero({
    campaignId,
    hero,
}: {
    campaignId: string;
    hero: DmDashboardData['party'][number];
}) {
    const figuresOf = useHeroFigures();

    const initial = hero.name
        .trim()
        .charAt(0)
        .toUpperCase();

    const fallback = (
        <span
            className="flex size-14 items-center justify-center rounded-full border-2 border-hud-line bg-hud-raised text-xl text-hud-ink"
            aria-hidden
        >
            {initial}
        </span>
    );

    return (
        <HudCard
            asChild
            className="hud-frame grid min-w-0 gap-3 p-3.5 transition-colors hover:bg-hud-raised"
        >
            <Link
                href={`/campaigns/${campaignId}/dm/characters/${hero.id}`}
            >
                <span className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-center gap-3">
                    <span className="relative size-14">
                        {hero.avatar ? (
                            <OptimizedImage
                                src={hero.avatar}
                                alt=""
                                width={56}
                                height={56}
                                className="size-14 rounded-full border-2 border-hud-line object-cover"
                                fallback={fallback}
                            />
                        ) : (
                            fallback
                        )}
                        {hero.level !== null && (
                            <span className="hud-num absolute -right-1.5 -bottom-1 grid size-6 place-items-center rounded-full border border-hud-accent bg-hud-page text-xs font-bold text-hud-accent-fg ring-2 ring-hud-page">
                                {hero.level}
                            </span>
                        )}
                    </span>
                    <span className="min-w-0">
                        <span className="hud-sc block text-base leading-tight break-words text-hud-ink">
                            {hero.name}
                        </span>
                        <span className="mt-0.5 block truncate text-sm text-hud-muted">
                            {[hero.race, hero.class]
                                .filter(Boolean)
                                .join(' · ')}
                        </span>
                    </span>
                </span>
                <span className="flex flex-wrap gap-1.5">
                    {figuresOf(hero).map((figure) => (
                        <HudPill key={figure} tone="meta">
                            {figure}
                        </HudPill>
                    ))}
                </span>
            </Link>
        </HudCard>
    );
}

export function DmPartyCard({
    campaignId,
    party,
    canCreate = true,
}: {
    campaignId: string;
    party: DmDashboardData['party'];
    canCreate?: boolean;
}) {
    const t = useTranslations('dashboard');

    const levels = party.flatMap(({ level }) => level ?? []);

    const count = party.length;

    const averageLevel = Number(
        (levels.reduce((a, b) => a + b, 0) / levels.length).toFixed(1)
    );

    const summary = levels.length
        ? t('party.summary', { count, averageLevel })
        : t('party.count', { count });

    return (
        <HudPanel className="hud-frame" data-tour="dashboard.party">
            <HudSection
                header={
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h2 className="hud-sc text-sm tracking-[.06em] text-hud-ink">
                            {t('party.title')}
                        </h2>
                        <p className="flex items-center gap-3 text-xs text-hud-muted">
                            {count > 0 ? summary : t('party.empty')}
                            <Link
                                href={`/campaigns/${campaignId}/dm/characters`}
                                className="font-medium text-hud-accent-fg underline-offset-4 hover:underline"
                            >
                                {t('party.all')}
                            </Link>
                        </p>
                    </div>
                }
            >
                <div className="grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-3 min-[1800px]:grid-cols-[repeat(auto-fill,minmax(21rem,1fr))]">
                    {party.map((hero) => (
                        <PartyHero
                            key={hero.id}
                            campaignId={campaignId}
                            hero={hero}
                        />
                    ))}
                    {canCreate && (
                        <Link
                            href={`/campaigns/${campaignId}/dm/characters/new`}
                            className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-hud-line p-4 text-hud-ink transition-colors hover:border-hud-muted hover:bg-hud-raised"
                        >
                            <Plus className="size-6" aria-hidden />
                            {t('party.new')}
                        </Link>
                    )}
                </div>
            </HudSection>
        </HudPanel>
    );
}

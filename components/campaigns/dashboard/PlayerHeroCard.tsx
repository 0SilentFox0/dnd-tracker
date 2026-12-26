'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { HeroHp } from '@/components/character-profile/summary/HeroHp';
import { HeroSummary } from '@/components/character-profile/summary/HeroSummary';
import { OptimizedImage } from '@/components/common/entity/images/OptimizedImage';
import { HudPill } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { CharacterStatus } from '@/lib/constants/characters';
import { useHeroFigures } from '@/lib/hooks/campaigns';
import { useRuleSystem } from '@/lib/hooks/systems';
import { useText } from '@/lib/i18n/react/use-text';
import { statColumnsOf } from '@/lib/utils/rules/systems/stats';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';
import type {
    DashboardHero,
    PlayerDashboardData,
} from '@/types/campaign/campaigns';

function HeroFacts({
    hero,
    system,
}: {
    hero: DashboardHero;
    system?: RuleSystemDefinition;
}) {
    const t = useTranslations('dashboard.hero');

    const figuresOf = useHeroFigures();

    const pending = hero.status === CharacterStatus.PENDING;

    return (
        <>
            <p className="truncate text-sm text-hud-muted">
                {hero.race}
                {system &&
                    statColumnsOf(system).has('classes') &&
                    ` · ${hero.class}`}
            </p>
            <p className="text-xs text-hud-muted">
                {[
                    ...(hero.level === null
                        ? []
                        : [t('level', { value: hero.level })]),
                    ...figuresOf(hero),
                ].join(' · ')}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5 empty:hidden">
                {pending && !hero.reviewNote && (
                    <HudPill tone="meta">{t('pending')}</HudPill>
                )}
                {pending && hero.reviewNote && (
                    <HudPill tone="accent">{t('returned')}</HudPill>
                )}
                {hero.seenLevel != null &&
                    hero.level !== null &&
                    hero.seenLevel < hero.level && (
                        <HudPill tone="accent">{t('newLevel')}</HudPill>
                    )}
            </div>
        </>
    );
}

export function PlayerHeroCard({
    campaignId,
    data,
}: {
    campaignId: string;
    data: PlayerDashboardData;
}) {
    const t = useTranslations('dashboard.hero');

    const text = useText();

    const { system } = useRuleSystem({ campaignId });

    const base = `/campaigns/${campaignId}`;

    const { hero, activeBattle } = data;

    if (!hero) {
        return (
            <section
                className="border-b border-hud-rule pb-4"
                data-tour="dashboard.hero"
            >
                <div className="rounded-lg border border-dashed border-hud-rule bg-hud-page/35 p-4 sm:p-5">
                    <p className="text-hud-ink">{t('none')}</p>
                    <Button asChild className="mt-3 w-full sm:w-auto">
                        <Link href={`${base}/character`}>{t('create')}</Link>
                    </Button>
                </div>
            </section>
        );
    }

    const pending = hero.status === CharacterStatus.PENDING;

    const href = `${base}/character`;

    const initial = (
        <span
            className="flex size-[120px] shrink-0 items-center justify-center rounded-full bg-hud-rule text-4xl text-hud-ink"
            aria-hidden
        >
            {hero.name.trim().charAt(0).toUpperCase()}
        </span>
    );

    return (
        <section
            className="ds-panel flex min-w-0 flex-col gap-4 rounded-xl p-4 sm:p-5"
            data-tour="dashboard.hero"
        >
            <div className="flex min-w-0 items-center gap-4 sm:gap-5">
                <Link
                    href={href}
                    aria-label={hero.name}
                    className="ds-interactive shrink-0 rounded-full"
                >
                    {hero.avatar ? (
                        <OptimizedImage
                            src={hero.avatar}
                            alt=""
                            width={120}
                            height={120}
                            className="size-24 shrink-0 rounded-full border-2 border-hud-line object-cover sm:size-[120px]"
                            fallback={initial}
                        />
                    ) : (
                        <span className="block rounded-full border-2 border-hud-line">
                            {initial}
                        </span>
                    )}
                </Link>
                <div className="min-w-0 flex-1">
                    <h2 className="hud-sc text-xl break-words text-hud-ink sm:text-2xl">
                        <Link href={href} className="ds-interactive">
                            {hero.name}
                        </Link>
                    </h2>
                    <HeroFacts hero={hero} system={system} />
                </div>
            </div>
            {pending && hero.reviewNote && (
                <p className="rounded-lg border border-hud-rule bg-hud-page/35 p-3 text-sm break-words text-hud-muted">
                    {hero.reviewNote}
                </p>
            )}
            {activeBattle && (
                <div className="flex flex-col gap-3 rounded-lg border border-hud-line bg-hud-page/35 p-3 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                        <HeroHp
                            hp={activeBattle.hp}
                            label={text(
                                system?.progression.hpLabel.chip ?? 'HP'
                            )}
                        />
                    </div>
                    <Button asChild className="w-full sm:w-auto">
                        <Link href={`${base}/battles/${activeBattle.battleId}`}>
                            {t('toBattle')}
                        </Link>
                    </Button>
                </div>
            )}
            <HeroSummary
                campaignId={campaignId}
                characterId={hero.id}
                inBattle={!!activeBattle}
            />
        </section>
    );
}

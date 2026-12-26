'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { BattlePlayerViewToggle } from '@/components/battle/scene/BattlePlayerViewToggle';
import { OptimizedImage } from '@/components/common/entity/images/OptimizedImage';
import { QueryState } from '@/components/common/states';
import { HudButton } from '@/components/hud';
import { FullscreenOverlay } from '@/components/ui/fullscreen-overlay';
import {
    useBattleSceneChrome,
    useBattleSceneData,
    useFxBusy,
} from '@/lib/hooks/battle';
import { useBattleSummary } from '@/lib/hooks/battles';
import { useText } from '@/lib/i18n/react/use-text';
import { cn } from '@/lib/utils';
import { HERO_STATUS_LABEL, resolveOutcome } from '@/lib/utils/battle/view';
import type { BattleSummaryHero } from '@/types/api';

const HEADLINE = {
    victory: 'text-hud-ink',
    defeat: 'text-[var(--enemy)]',
    unknown: 'text-[var(--ink)]',
} as const;

const STATS = ['damageDealt', 'healingDone', 'kills', 'damageTaken'] as const;

function HeroCard({ hero }: { hero: BattleSummaryHero }) {
    const t = useTranslations('battle.resultScreen');

    const text = useText();

    return (
        <li className="border border-white/[.18] bg-black/30 p-3">
            <div className="flex items-center gap-3">
                {hero.avatar && (
                    <OptimizedImage
                        src={hero.avatar}
                        alt=""
                        width={40}
                        height={40}
                        className="size-10 shrink-0 rounded-full object-cover"
                    />
                )}
                <span className="hud-sc min-w-0 flex-1 truncate text-lg tracking-[.06em] text-[var(--ink)]">
                    {hero.name}
                </span>
                <span
                    className={cn(
                        'text-sm',
                        hero.status === 'active'
                            ? 'text-[#9fcf9a]'
                            : 'text-[#e9a08f]'
                    )}
                >
                    {text(HERO_STATUS_LABEL[hero.status])}
                </span>
            </div>
            <dl className="mt-2 grid grid-cols-4 gap-2 text-center">
                {STATS.map((key) => (
                    <div key={key} className="flex flex-col-reverse">
                        <dt className="text-xs text-[var(--hud-muted)]">
                            {t(`stats.${key}`)}
                        </dt>
                        <dd className="hud-sc text-xl font-bold text-[var(--ink)]">
                            {hero[key]}
                        </dd>
                    </div>
                ))}
            </dl>
        </li>
    );
}

export function BattleResultScreen() {
    const t = useTranslations('battle.resultScreen');

    const {
        campaignId,
        battleId,
        battle,
        viewer: { isDM, readOnly },
    } = useBattleSceneData();

    const {
        dialogs: { resultScreen },
    } = useBattleSceneChrome();

    const summary = useBattleSummary(campaignId, battleId, resultScreen.open);

    const fxBusy = useFxBusy();

    if (!resultScreen.open || fxBusy) return null;

    const outcome =
        summary.data?.outcome ??
        resolveOutcome(
            battle.battleLog ?? [],
            battle.initiativeOrder,
            battle.rules
        );

    const outcomeKey = outcome ?? 'unknown';

    const exitHref = isDM
        ? `/campaigns/${campaignId}/dm/battles`
        : `/campaigns/${campaignId}`;

    return (
        <FullscreenOverlay
            label={t('aria')}
            className="z-[70] flex flex-col items-center overflow-y-auto bg-[radial-gradient(circle_at_50%_30%,rgba(60,48,24,.9),rgba(8,7,6,.97)_65%)] px-4 py-10 text-center [--hud-muted:#b5aa98] [--ink:#efe5d2]"
        >
            <div className="my-auto flex w-full max-w-xl flex-col items-center">
                <h2
                    className={cn(
                        'hud-sc text-3xl font-extrabold tracking-[.14em]',
                        HEADLINE[outcomeKey]
                    )}
                >
                    {t(`outcome.${outcomeKey}`)}
                </h2>
                <p className="mt-1 text-sm text-[var(--hud-muted)]">
                    {t('rounds', {
                        rounds: summary.data?.rounds ?? battle.currentRound,
                    })}
                </p>
                <div className="mt-6 w-full text-left">
                    <QueryState
                        query={summary}
                        loading={
                            <p className="text-center text-sm text-[var(--hud-muted)]">
                                {t('counting')}
                            </p>
                        }
                    >
                        {(data) => (
                            <ul className="flex flex-col gap-2">
                                {data.heroes.map((hero) => (
                                    <HeroCard
                                        key={hero.participantId}
                                        hero={hero}
                                    />
                                ))}
                            </ul>
                        )}
                    </QueryState>
                </div>
                <div className="mt-8 flex w-full max-w-xs flex-col gap-3">
                    {readOnly ? (
                        <BattlePlayerViewToggle className="mx-auto" />
                    ) : (
                        <Link
                            href={exitHref}
                            className="hud-sc flex h-12 items-center justify-center border border-hud-accent bg-hud-accent text-lg font-bold tracking-[.06em] text-hud-accent-ink"
                        >
                            {t('exit')}
                        </Link>
                    )}
                    <HudButton
                        type="button"
                        onClick={() => resultScreen.setOpen(false)}
                        className="hud-sc flex h-10 items-center justify-center border border-white/[.25] text-base tracking-[.06em] text-[var(--ink)]"
                    >
                        {t('review')}
                    </HudButton>
                </div>
            </div>
        </FullscreenOverlay>
    );
}

'use client';

import { useTranslations } from 'next-intl';

import { AdvanceRow, TILE_GRID_TALENTS } from './AdvanceRow';
import type { AdvanceView } from './useAdvanceView';

import type { AdvancePrice } from '@/systems/wfrpcareers/hooks';
import {
    type AdvancementRules,
    talentCost,
} from '@/systems/wfrpcareers/rules/advancement';
import type { FeatEntry } from '@/types/content/feats';

interface Props {
    feats: FeatEntry[];
    talents: Record<string, number>;
    pricing: { rules: AdvancementRules; flat?: boolean };
    available: number;
    price: (feat: FeatEntry, base: number) => AdvancePrice;
    buy: { pending: boolean; onBuy: (featId: string) => void };
    view: AdvanceView;
}

export function TalentRows({
    feats,
    talents,
    pricing,
    available,
    price,
    buy,
    view,
}: Props) {
    const t = useTranslations('wfrpAdvancement.ui');

    const shown = feats.filter((f) => f.xpCost != null || talents[f.id]);

    const known = new Set(feats.map((f) => f.id));

    const orphans = Object.entries(talents).filter(([id]) => !known.has(id));

    if (shown.length === 0 && orphans.length === 0)
        return <p className="text-sm text-hud-muted">{t('noTalents')}</p>;

    return (
        <ul className={TILE_GRID_TALENTS}>
            {shown.map((feat) => {
                const rank = talents[feat.id] ?? 0;

                const max = feat.maxRank ?? 1;

                const priced =
                    rank >= max || feat.xpCost == null
                        ? null
                        : price(
                              feat,
                              talentCost(
                                  feat.xpCost,
                                  rank,
                                  pricing.rules,
                                  pricing.flat
                              )
                          );

                if (
                    !view.keep(
                        {
                            texts: [feat.name, feat.description],
                            cost: priced?.cost ?? null,
                            outOfCareer: priced?.outOfCareer,
                            bought: rank > 0,
                        },
                        available
                    )
                )
                    return null;

                return (
                    <AdvanceRow
                        key={feat.id}
                        label={feat.name}
                        value={t('rank', { rank, max })}
                        hint={feat.description}
                        price={{
                            cost: priced?.cost ?? null,
                            outOfCareer: priced?.outOfCareer,
                            limitLabel:
                                priced?.limitLabel ??
                                (rank >= max ? t('maxRank') : t('noCost')),
                        }}
                        available={available}
                        pending={buy.pending}
                        onBuy={() => buy.onBuy(feat.id)}
                    />
                );
            })}
            {!view.isNarrowed &&
                orphans.map(([id, rank]) => (
                    <li
                        key={id}
                        className="ds-inset flex justify-between gap-2 rounded-xl p-2 text-sm text-hud-muted"
                    >
                        <span>{t('unknownTalent')}</span>
                        <b className="tabular-nums">
                            {t('rankOnly', { rank })}
                        </b>
                    </li>
                ))}
        </ul>
    );
}

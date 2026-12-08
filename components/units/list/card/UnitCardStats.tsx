'use client';

import { useTranslations } from 'next-intl';
import { Eye, Footprints, Skull, Star, Zap } from 'lucide-react';

import { HexBadge } from '@/components/common/badges';
import { type IconStatItem,IconStatRow } from '@/components/common/entity/IconStatRow';
import { signed } from '@/lib/utils/common/format';
import type { UnitCardModel } from '@/lib/utils/units/card-model';

export function UnitCardStats({ model }: { model: UnitCardModel }) {
    const t = useTranslations('units.card.stats');

    const tg = useTranslations('gameTerms.abilities');

    const { stats } = model;

    const items: Array<IconStatItem | null> = [
        { icon: Zap, value: signed(stats.initiative), label: t('initiative') },
        { icon: Footprints, value: stats.speed, label: t('speed') },
        stats.cr === null
            ? null
            : { icon: Skull, value: stats.cr, label: t('cr'), tone: 'accent' },
        stats.xp === null ? null : { icon: Star, value: stats.xp, label: t('xp') },
        stats.passivePerception === null
            ? null
            : { icon: Eye, value: stats.passivePerception, label: t('perception') },
    ];

    return (
        <div className="space-y-4">
            <IconStatRow
                items={items.filter((i): i is IconStatItem => i !== null)}
            />
            <div className="flex flex-wrap justify-between gap-y-2">
                {model.abilities.map(a => (
                    <div key={a.key} className="flex flex-col items-center">
                        <HexBadge
                            value={signed(a.mod)}
                            label={tg(`${a.key}.label`)}
                            tone={a.high ? 'accent' : 'neutral'}
                        />
                        <span className="hud-num text-xs text-hud-muted">
                            {tg(`${a.key}.short`)} {a.score}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
}

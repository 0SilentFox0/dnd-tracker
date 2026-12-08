'use client';

import { useTranslations } from 'next-intl';

import { HexBadge } from '@/components/common/badges';
import { type IconStatItem,IconStatRow } from '@/components/common/entity/IconStatRow';
import { signed } from '@/lib/utils/common/format';
import type { UnitCardModel } from '@/lib/utils/units/card-model';

export function UnitCardStats({ model }: { model: UnitCardModel }) {
    const tg = useTranslations('gameTerms.abilities');

    return (
        <div>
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

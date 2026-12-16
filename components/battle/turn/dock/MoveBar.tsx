import { useTranslations } from 'next-intl';

import { actionIcon } from '@/components/hud/icons/battle';

const SEGMENTS = 6;

export function MoveBar({ used, max }: { used: number; max: number }) {
    const t = useTranslations('battle.dock');

    const left = Math.max(0, max - used);

    const lit = max ? Math.ceil((left / max) * SEGMENTS - 1e-6) : 0;

    const Icon = actionIcon.move;

    return (
        <div
            role="meter"
            aria-label={t('move')}
            aria-valuemin={0}
            aria-valuemax={max}
            aria-valuenow={left}
            className="hud-dock-move"
        >
            <div className="hud-dock-move-head hud-sc">
                <Icon aria-hidden />
                <span>{t('move')}</span>
            </div>
            <span className="hud-dock-move-num">
                {Math.floor(left + 1e-6)} / {Math.floor(max + 1e-6)}
            </span>
            <div aria-hidden className="hud-dock-segs">
                {Array.from({ length: SEGMENTS }, (_, i) => (
                    <i key={i} data-off={i >= lit || undefined} />
                ))}
            </div>
        </div>
    );
}

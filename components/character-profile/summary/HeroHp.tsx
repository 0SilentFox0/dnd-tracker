import { type HpTone,hpTone } from '@/lib/utils/battle/view/health';
import { clamp } from '@/lib/utils/common/clamp';
import type { HeroHpValue } from '@/types/campaign/campaigns';

const TONE_GRADIENT: Record<HpTone, string> = {
    high: 'linear-gradient(#9be87a, #3c8a2c)',
    mid: 'linear-gradient(#ffe27a, #c4921a)',
    low: 'linear-gradient(#ff8264, #a32216)',
};

export function HeroHp({
    hp,
    label = 'HP',
}: {
    hp: HeroHpValue;
    label?: string;
}) {
    const pct =
        hp.max > 0
            ? clamp((hp.current / hp.max) * 100, 0, 100)
            : 0;

    return (
        <div className="min-w-0">
            <p className="text-hud-ink text-sm">
                {label}{' '}
                <span className="hud-num">
                    {hp.current}/{hp.max}
                </span>
                {hp.temp > 0 && (
                    <span className="hud-num text-hud-muted">
                        {' '}
                        (+{hp.temp})
                    </span>
                )}
            </p>
            <div
                role="meter"
                aria-label={label}
                aria-valuemin={0}
                aria-valuemax={hp.max}
                aria-valuenow={hp.current}
                aria-valuetext={`${hp.current}/${hp.max}`}
                className="ds-inset mt-1 h-2 overflow-hidden rounded-full"
            >
                <div
                    className="h-full rounded-full"
                    data-hp-tone={hpTone(pct / 100)}
                    style={{
                        width: `${pct}%`,
                        background: TONE_GRADIENT[hpTone(pct / 100)],
                    }}
                />
            </div>
        </div>
    );
}

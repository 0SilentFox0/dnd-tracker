import { useTranslations } from 'next-intl';
import { Star } from 'lucide-react';

import { ScaleFill } from './SheetBar';
import { LABEL } from './SheetVitals';

import { cn } from '@/lib/utils';
import { xpProgress } from '@/lib/utils/characters/xp';

export function SheetLevelCell({
    level,
    xp,
}: {
    level: number;
    xp: { value: number; levelUp: boolean } | null;
}) {
    const t = useTranslations('characterProfile.hero');

    return (
        <div className="motion-rise col-span-full flex flex-col justify-center gap-2.5 border-b border-hud-rule p-4 lg:col-span-1 lg:border-b-0 lg:px-5">
            <h2 className={LABEL}>
                <Star aria-hidden className="size-5 text-hud-accent-fg" />
                {t('levelLabel')}
            </h2>
            <div className="flex items-center gap-4">
                <b className="hud-num text-3xl leading-none text-hud-ink lg:text-5xl">
                    {level}
                </b>
                {xp && (
                    <SheetXpBar
                        level={level}
                        xp={xp.value}
                        ready={xp.levelUp}
                    />
                )}
            </div>
        </div>
    );
}

export function SheetXpBar({
    level,
    xp,
    ready,
}: {
    level: number;
    xp: number;
    ready: boolean;
}) {
    const t = useTranslations('characterProfile.hero');

    const progress = xpProgress(xp, level);

    const fill =
        progress.next === null
            ? 1
            : Math.min(1, progress.current / progress.next);

    const value =
        progress.next === null
            ? t('xpMax', { value: progress.current })
            : t('xp', { value: progress.current, next: progress.next });

    const note = ready
        ? t('xpReady')
        : progress.next !== null
          ? t('xpToNext', { left: progress.next - progress.current })
          : null;

    return (
        <div className="grid min-w-0 flex-1 gap-2">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="text-base font-bold text-hud-ink tabular-nums">
                    {value}
                </span>
                {note && (
                    <span
                        className={cn(
                            'text-sm tabular-nums',
                            ready
                                ? 'font-bold text-hud-accent-fg'
                                : 'text-hud-muted'
                        )}
                    >
                        {note}
                    </span>
                )}
            </div>
            <div
                role="progressbar"
                aria-label={value}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(fill * 100)}
                aria-valuetext={note ? `${value} · ${note}` : value}
                className="relative h-2.5 overflow-hidden rounded-full bg-(--sheet-track) shadow-[0_0_0_1px_var(--color-hud-line)]"
            >
                <ScaleFill ratio={fill} className="bg-hud-accent" />
            </div>
        </div>
    );
}

import { useTranslations } from 'next-intl';
import { Star } from 'lucide-react';

import { ScaleFill } from './SheetBar';
import { LABEL } from './SheetVitals';

import { cn } from '@/lib/utils';
import type { SheetRest } from '@/types/characters/sheet';

type SheetXp = NonNullable<SheetRest['xp']>;

export function SheetLevelCell({
    level,
    xp,
}: {
    level: number;
    xp?: SheetXp | null;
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
                {xp && <SheetXpBar xp={xp} />}
            </div>
        </div>
    );
}

export function SheetXpBar({ xp }: { xp: SheetXp }) {
    const t = useTranslations('characterProfile.hero');

    const { next, levelUp } = xp;

    const current = Math.max(0, xp.value);

    const fill = next === null ? 1 : Math.min(1, current / next);

    const value =
        next === null
            ? t('xpMax', { value: current })
            : t('xp', { value: current, next });

    const note = levelUp
        ? t('xpReady')
        : next !== null
          ? t('xpToNext', { left: next - current })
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
                            levelUp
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

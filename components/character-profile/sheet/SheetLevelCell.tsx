import { useTranslations } from 'next-intl';
import { Star } from 'lucide-react';

import { SheetXpBar } from './SheetPortraitStrip';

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
            <h2 className="hud-title flex items-center gap-2 text-base text-hud-muted lg:text-lg">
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

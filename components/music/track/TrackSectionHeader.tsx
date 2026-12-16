import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

export function TrackSectionHeader({
    icon,
    title,
    count,
    trailing,
}: {
    icon: ReactNode;
    title: string;
    count: number;
    trailing?: ReactNode;
}) {
    const t = useTranslations('music.section');

    return (
        <div className="flex flex-col gap-2">
            <div className="flex items-center gap-4">
                <span
                    aria-hidden
                    className="relative grid size-14 shrink-0 place-items-center text-hud-accent-fg"
                >
                    <span className="absolute inset-2 rotate-45 rounded-sm border border-hud-accent-2 bg-hud-field" />
                    <span className="absolute inset-0.5 rotate-45 rounded-sm border border-hud-accent-2/40" />
                    <span className="relative flex">{icon}</span>
                </span>
                <h2 className="hud-sc min-w-0 truncate text-2xl text-hud-ink">
                    {title}
                </h2>
                <span className="shrink-0 text-base text-hud-muted">
                    {t('count', { count })}
                </span>
                {trailing && <div className="ml-auto shrink-0">{trailing}</div>}
            </div>
            <div aria-hidden className="orn orn-gold" />
        </div>
    );
}

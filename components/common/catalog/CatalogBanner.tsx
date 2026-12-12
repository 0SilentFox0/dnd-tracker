import type { ReactNode } from 'react';

export interface CatalogStat {
    key: string;
    icon: ReactNode;
    value: number | string;
    label: string;
}

export function CatalogBanner({
    stats,
    art,
}: {
    stats: CatalogStat[];
    art?: ReactNode;
}) {
    return (
        <div
            role="group"
            className="ds-inset relative overflow-hidden rounded-lg bg-gradient-to-r from-hud-panel to-transparent"
        >
            {art && (
                <div
                    data-slot="catalog-art"
                    className="pointer-events-none absolute inset-0 opacity-40"
                >
                    {art}
                    <div className="absolute inset-0 bg-gradient-to-r from-hud-panel via-hud-panel/70 to-transparent" />
                </div>
            )}
            <div className="relative flex flex-wrap gap-x-8 gap-y-2 p-3 sm:p-4">
                {stats.map((s) => (
                    <div key={s.key} className="flex items-center gap-2">
                        <span className="text-hud-accent-fg" aria-hidden>
                            {s.icon}
                        </span>
                        <span className="hud-num hud-stat text-hud-ink">
                            {s.value}
                        </span>
                        <span className="hud-label">{s.label}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

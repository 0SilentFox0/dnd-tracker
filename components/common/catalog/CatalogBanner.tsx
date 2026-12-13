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
            className="ds-inset relative isolate overflow-hidden rounded-xl border border-hud-accent/30"
        >
            {art && (
                <div
                    data-slot="catalog-art"
                    className="pointer-events-none absolute inset-0 -z-10"
                >
                    {art}
                    <div className="absolute inset-0 bg-gradient-to-r from-hud-panel via-hud-panel/60 to-transparent" />
                    <div className="absolute inset-0 bg-gradient-to-t from-hud-panel/90 via-transparent to-transparent" />
                </div>
            )}
            <div className="flex min-h-28 flex-wrap items-end gap-x-10 gap-y-3 p-4 sm:min-h-36 sm:p-6">
                {stats.map((s) => (
                    <div key={s.key} className="flex items-center gap-3">
                        <span
                            aria-hidden
                            className="flex size-10 items-center justify-center rounded-full border border-hud-accent/50 bg-hud-field/70 text-hud-accent-fg"
                        >
                            {s.icon}
                        </span>
                        <span className="flex flex-col leading-none">
                            <span className="hud-num hud-stat text-3xl text-hud-ink">
                                {s.value}
                            </span>
                            <span className="hud-label mt-1">{s.label}</span>
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
}

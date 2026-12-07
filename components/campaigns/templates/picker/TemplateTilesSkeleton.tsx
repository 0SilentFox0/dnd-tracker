export function TemplateTilesSkeleton({ count = 4 }: { count?: number }) {
    return (
        <div
            className="grid gap-3 md:grid-cols-2"
            data-slot="template-tiles-skeleton"
            aria-hidden
        >
            {Array.from({ length: count }, (_, i) => (
                <div
                    key={i}
                    className="flex min-h-36 overflow-hidden rounded-xl border border-hud-edge bg-hud-panel"
                >
                    <div className="ds-skeleton w-28 shrink-0 sm:w-36" />
                    <div className="flex-1 space-y-2 p-4">
                        <div className="ds-skeleton h-5 w-24 rounded-lg" />
                        <div className="ds-skeleton h-6 w-3/5 rounded-lg" />
                        <div className="ds-skeleton h-4 w-full rounded-lg" />
                        <div className="ds-skeleton h-4 w-4/5 rounded-lg" />
                    </div>
                </div>
            ))}
        </div>
    );
}

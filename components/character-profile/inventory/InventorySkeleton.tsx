export function InventorySkeleton() {
    return (
        <div aria-hidden className="space-y-4">
            <div className="ds-skeleton h-12 rounded-lg" />
            <div className="grid grid-cols-5 gap-1.5 p-1 lg:grid-cols-6">
                {Array.from({ length: 30 }, (_, i) => (
                    <div
                        key={i}
                        className="ds-skeleton aspect-square min-h-11 rounded-lg"
                    />
                ))}
            </div>
        </div>
    );
}

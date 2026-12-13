export interface LevelTrackLevel {
    key: string;
    label: string;
}

export function LevelTrack({ levels }: { levels: LevelTrackLevel[] }) {
    if (levels.length === 0) return null;

    return (
        <ol className="flex flex-wrap items-center gap-y-1 pt-1">
            {levels.map((level, i) => (
                <li key={level.key} className="flex items-center">
                    {i > 0 && (
                        <span
                            aria-hidden
                            data-slot="level-link"
                            className="mx-1.5 h-px w-4 bg-hud-accent/50 sm:w-6"
                        />
                    )}
                    <span
                        aria-hidden
                        data-slot="level-node"
                        className="mr-1.5 size-2.5 shrink-0 rotate-45 border border-hud-accent bg-hud-field"
                    />
                    <span className="text-xs text-hud-ink/80">
                        {level.label}
                    </span>
                </li>
            ))}
        </ol>
    );
}

const MAX_PIPS = 5;

/** What is left of a budget; a number when pips would not fit */
export function BudgetPips({
    left,
    max,
    color,
}: {
    left: number;
    max: number;
    color: string;
}) {
    const count = `${left}/${max}`;

    if (max > MAX_PIPS) return <span className="hud-dock-count">{count}</span>;

    return (
        <span className="flex h-5 items-center gap-0.5">
            <span className="sr-only">{count}</span>
            {Array.from({ length: max }, (_, i) => (
                <i
                    key={i}
                    aria-hidden
                    data-pip={i < left ? 'left' : 'spent'}
                    className="size-[5px] rotate-45 border"
                    style={{
                        borderColor: color,
                        background: i < left ? color : undefined,
                    }}
                />
            ))}
        </span>
    );
}

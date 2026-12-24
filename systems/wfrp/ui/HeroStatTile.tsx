export function HeroStatTile({
    label,
    short,
    value,
}: {
    label: string;
    short: string;
    value: string;
}) {
    return (
        <div
            aria-label={label}
            className="min-w-0 border-l border-hud-rule px-4 first:border-l-0 max-lg:nth-[4]:border-l-0"
        >
            <dd className="hud-num truncate text-2xl leading-none text-hud-ink">
                {value}
            </dd>
            <dt className="hud-label mt-1.5">{short}</dt>
        </div>
    );
}

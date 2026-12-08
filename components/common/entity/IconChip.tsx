import type { LucideIcon } from 'lucide-react';

export function IconChip({
    icon: Icon,
    label,
    value,
}: {
    icon: LucideIcon;
    label: string;
    value?: string | number;
}) {
    return (
        <span title={label} className="inline-flex min-w-0 items-center gap-2 text-sm text-hud-muted">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-hud-line bg-hud-field">
                <Icon aria-hidden className="size-4" />
            </span>
            <span className="truncate">{label}</span>
            {value !== undefined && <b className="hud-num text-hud-ink">{value}</b>}
        </span>
    );
}

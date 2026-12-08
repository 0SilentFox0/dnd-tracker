import type { ReactNode } from 'react';
import { Shield, User } from 'lucide-react';

import { EntityIcon } from '@/components/common/entity/EntityIcon';

const HEX = '[clip-path:polygon(50%_0,100%_25%,100%_75%,50%_100%,0_75%,0_25%)]';

function Chip({
    icon,
    label,
    value,
}: {
    icon: ReactNode;
    label: string;
    value: string;
}) {
    return (
        <div className="flex min-w-0 items-center gap-3">
            <span
                aria-hidden
                className={`relative flex size-12 shrink-0 items-center justify-center bg-hud-line ${HEX}`}
            >
                <span
                    className={`absolute inset-px flex items-center justify-center bg-hud-surface text-hud-accent-fg ${HEX}`}
                >
                    {icon}
                </span>
            </span>
            <div className="min-w-0">
                <p className="text-xs text-hud-muted">{label}</p>
                <p className="hud-title truncate text-lg text-hud-ink">
                    {value}
                </p>
            </div>
        </div>
    );
}

export function SheetIdentityChips({
    race,
    className,
    labels,
    extra,
}: {
    race: { name: string; icon: string | null };
    className: { name: string; icon: string | null };
    labels: { race: string; class: string; extra: string };
    extra?: string | null;
}) {
    const icon = (src: string | null, name: string, fallback: ReactNode) => (
        <EntityIcon
            src={src}
            name={name}
            size={48}
            emoji
            className="size-8 rounded-none bg-transparent text-hud-accent-fg"
            fallback={fallback}
        />
    );

    return (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 max-lg:hidden">
            {race.name && (
                <Chip
                    icon={icon(
                        race.icon,
                        race.name,
                        <User aria-hidden className="size-5" />
                    )}
                    label={labels.race}
                    value={race.name}
                />
            )}
            {className.name && (
                <>
                    <span aria-hidden className="h-8 w-px bg-hud-faint-deco" />
                    <Chip
                        icon={icon(
                            className.icon,
                            className.name,
                            <Shield aria-hidden className="size-5" />
                        )}
                        label={labels.class}
                        value={className.name}
                    />
                </>
            )}
            {extra && (
                <>
                    <span aria-hidden className="h-8 w-px bg-hud-faint-deco" />
                    <div className="min-w-0">
                        <p className="text-xs text-hud-muted">{labels.extra}</p>
                        <p className="hud-title truncate text-lg text-hud-ink">
                            {extra}
                        </p>
                    </div>
                </>
            )}
        </div>
    );
}

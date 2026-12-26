import { Fragment, type ReactNode } from 'react';
import { Shield, User } from 'lucide-react';

import { EntityIcon } from '@/components/common/entity/images/EntityIcon';

const HEX = '[clip-path:polygon(50%_0,100%_25%,100%_75%,50%_100%,0_75%,0_25%)]';

function Divider() {
    return <span aria-hidden className="h-8 w-px bg-hud-faint-deco" />;
}

function Field({ label, value }: { label: string; value: string }) {
    return (
        <div className="min-w-0">
            <p className="text-xs text-hud-muted">{label}</p>
            <p className="hud-title truncate text-lg text-hud-ink">{value}</p>
        </div>
    );
}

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
            <Field label={label} value={value} />
        </div>
    );
}

export function SheetIdentityChips({
    race,
    heroClass,
    extras,
}: {
    race: { label: string; name: string; icon: string | null };
    heroClass: { label: string; name: string; icon: string | null };
    extras: { label: string; value: string | null | undefined }[];
}) {
    const icon = (src: string | null, name: string, fallback: ReactNode) => (
        <EntityIcon
            src={src}
            name={name}
            size={48}
            emoji
            className="size-full rounded-none bg-transparent text-hud-accent-fg"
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
                    label={race.label}
                    value={race.name}
                />
            )}
            {heroClass.name && (
                <>
                    <Divider />
                    <Chip
                        icon={icon(
                            heroClass.icon,
                            heroClass.name,
                            <Shield aria-hidden className="size-5" />
                        )}
                        label={heroClass.label}
                        value={heroClass.name}
                    />
                </>
            )}
            {extras.map(
                (x) =>
                    x.value && (
                        <Fragment key={x.label}>
                            <Divider />
                            <Field label={x.label} value={x.value} />
                        </Fragment>
                    )
            )}
        </div>
    );
}

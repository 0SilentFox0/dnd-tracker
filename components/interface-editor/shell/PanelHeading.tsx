import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

export function PanelHeading({
    icon: Icon,
    title,
    children,
}: {
    icon: LucideIcon;
    title: string;
    /** the button at the right */
    children?: ReactNode;
}) {
    return (
        <div className="flex shrink-0 items-center gap-2 border-b border-hud-faint-deco pb-3">
            <Icon className="size-6 text-hud-accent-fg" aria-hidden />
            <h2 className="hud-sc min-w-0 flex-1 truncate text-xl text-hud-accent-fg">
                {title}
            </h2>
            {children}
        </div>
    );
}

import type { ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

/** What the page is busy with, announced to screen readers; `children` may end with a way to stop it. */
export function BusyNote({ children, action }: { children: ReactNode; action?: ReactNode }) {
    return (
        <div className="pointer-events-auto flex items-center gap-3 rounded-lg border border-hud-line bg-hud-panel px-4 py-2 text-sm text-hud-ink">
            <Loader2 className="size-4 shrink-0 animate-spin text-hud-muted motion-reduce:animate-none" aria-hidden />
            <p role="status">{children}</p>
            {action}
        </div>
    );
}

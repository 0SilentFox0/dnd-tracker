import type { ReactNode } from 'react';

import './charts.css';
import { HudPanel } from '@/components/hud/page';

export function ChartPanel({
    title,
    empty,
    emptyText,
    fill = false,
    children,
}: {
    title: string;
    empty?: boolean;
    emptyText?: string;
    fill?: boolean;
    children: ReactNode;
}) {
    return (
        <HudPanel
            as="div"
            className={
                fill
                    ? 'admin-chart flex h-full min-h-0 min-w-0 flex-col gap-2'
                    : 'admin-chart min-w-0 space-y-3'
            }
        >
            <h3 className="hud-sc text-sm">{title}</h3>
            {empty ? (
                <p className="py-10 text-center text-sm text-hud-muted">
                    {emptyText}
                </p>
            ) : fill ? (
                <div className="min-h-48 flex-1 lg:min-h-0">{children}</div>
            ) : (
                children
            )}
        </HudPanel>
    );
}

import type { ReactNode } from 'react';

export function ArtSection({
    as: Tag = 'section',
    title,
    children,
}: {
    as?: 'section' | 'div';
    title?: string;
    children: ReactNode;
}) {
    return (
        <Tag className="space-y-3 rounded-lg border border-hud-rule bg-black/20 p-3">
            {title && <h3 className="hud-label">{title}</h3>}
            {children}
        </Tag>
    );
}

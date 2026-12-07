import type { ReactNode } from 'react';

export function TemplateSection({
    title,
    description,
    children,
}: {
    title: string;
    description?: string;
    children: ReactNode;
}) {
    return (
        <section className="space-y-3">
            <div>
                <h3 className="text-lg font-semibold text-hud-ink">{title}</h3>
                {description && (
                    <p className="text-sm text-hud-muted">{description}</p>
                )}
            </div>
            {children}
        </section>
    );
}

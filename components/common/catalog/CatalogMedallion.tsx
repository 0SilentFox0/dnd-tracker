import type { ReactNode } from 'react';

import { EntityIcon } from '@/components/common/entity/images/EntityIcon';

export function CatalogMedallion({
    src,
    name,
    fallback,
}: {
    src?: string | null;
    name: string;
    fallback?: ReactNode;
}) {
    return (
        <span className="metal-bronze flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[radial-gradient(var(--color-hud-raised),var(--color-hud-page))] p-0.5 shadow-[inset_0_0_0_2px_var(--m2)] sm:size-24">
            <EntityIcon
                src={src}
                name={name}
                size={96}
                fallback={fallback}
                className="hud-sc size-full rounded-sm bg-transparent text-2xl text-hud-ink"
            />
        </span>
    );
}

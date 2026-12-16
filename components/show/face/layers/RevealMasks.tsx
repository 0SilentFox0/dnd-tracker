import type { RevealLayer } from './effect-map';

import { cn } from '@/lib/utils';
import { zoneClipPath } from '@/lib/utils/show/layers/zones';

export function RevealMasks({
    layers,
    editing,
    exiting,
}: {
    layers: RevealLayer[];
    editing: boolean;
    exiting?: ReadonlySet<string>;
}) {
    return (
        <>
            {layers.map((l) => (
                <div
                    key={l.id}
                    data-layer-id={l.id}
                    className={cn(
                        'pointer-events-none absolute inset-0',
                        `show-reveal--${l.cover}`,
                        editing && 'opacity-70',
                        exiting?.has(l.id) && 'motion-reveal-exit'
                    )}
                    style={{ clipPath: zoneClipPath(l.zone) }}
                />
            ))}
        </>
    );
}

import { DarknessLayer,StaticTone } from './CssAtmosphere';
import { DrawingSvg } from './DrawingSvg';
import {
    type EffectLayer,
    type FxMode,
    particleEffects,
    type RevealLayer,
} from './effect-map';
import { FxCanvas } from './FxCanvas';
import { OverlayImage } from './OverlayImage';
import { RevealMasks } from './RevealMasks';

import { bucketOf } from '@/lib/utils/show/layers/draft-layers';
import type { SlideLayer } from '@/types/media/show-layers';

export function SlideLayers({
    layers,
    aspect,
    motion,
}: {
    layers: SlideLayer[];
    aspect: number;
    motion: {
        appear: boolean;
        fx: FxMode;
        density: number;
        editing: boolean;
        exiting?: ReadonlySet<string>;
    };
}) {
    const sorted = layers
        .map((l, i) => ({ l, i }))
        .sort((a, b) => bucketOf(a.l) - bucketOf(b.l) || a.i - b.i)
        .map((x) => x.l);

    const images = sorted.filter((l) => l.type === 'image');

    const drawings = sorted.filter((l) => l.type === 'drawing');

    const effects = sorted.filter(
        (l): l is EffectLayer => l.type === 'effect'
    );

    const reveals = sorted.filter((l): l is RevealLayer => l.type === 'reveal');

    const particles = particleEffects(effects);

    return (
        <>
            {effects
                .filter((l) => l.kind === 'darkness')
                .map((l) => (
                    <DarknessLayer key={l.id} layer={l} />
                ))}
            {images.map((l) => (
                <OverlayImage
                    key={l.id}
                    layer={l}
                    appear={motion.appear}
                    exiting={motion.exiting?.has(l.id)}
                />
            ))}
            {motion.fx === 'static'
                ? effects.map((l) => <StaticTone key={l.id} layer={l} />)
                : particles.length > 0 && (
                      <FxCanvas
                          effects={particles}
                          view={{ mode: motion.fx, density: motion.density }}
                      />
                  )}
            {drawings.length > 0 && (
                <DrawingSvg layers={drawings} aspect={aspect} />
            )}
            {reveals.length > 0 && (
                <RevealMasks
                    layers={reveals}
                    editing={motion.editing}
                    exiting={motion.exiting}
                    fx={motion.fx}
                />
            )}
        </>
    );
}

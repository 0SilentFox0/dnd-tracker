import { useId, useMemo } from 'react';

import type { FxMode, RevealLayer } from './effect-map';

import { useElementSize } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import { zoneClipPath, zoneSvgPath } from '@/lib/utils/show/layers/zones';

type Size = { w: number; h: number };

const FOG_TINT =
    '0.45 0 0 0 0.36  0.45 0 0 0 0.4  0.45 0 0 0 0.45  0.7 0 0 0 0.5';

const FOG_EDGE_ALPHA = 0.83;

const svgUrl = (svg: string) =>
    `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

const geometry = ({ w, h }: Size) => {
    const feather = 0.015 * Math.min(w, h);

    const bleed = feather * 3;

    return {
        feather,
        bleed,
        region: { x: -bleed, y: -bleed, width: w + bleed * 2, height: h + bleed * 2 },
    };
};

const GRAIN_GREY = '1 0 0 0 0  1 0 0 0 0  1 0 0 0 0  0 0 0 0 1';

export function RevealMasks({
    layers,
    editing,
    exiting,
    fx = 'static',
}: {
    layers: RevealLayer[];
    editing: boolean;
    exiting?: ReadonlySet<string>;
    fx?: FxMode;
}) {
    const { ref, size } = useElementSize<HTMLDivElement>();

    const measured = size.width > 0 && size.height > 0;

    return (
        <div
            ref={ref}
            data-reveal-masks
            className="pointer-events-none absolute inset-0"
        >
            {layers.map((l) => {
                const className = cn(
                    'pointer-events-none absolute inset-0',
                    editing && 'opacity-70',
                    exiting?.has(l.id) && 'motion-reveal-exit'
                );

                // Until measured keep the flat clip so thumbnails and SSR never flash uncovered.
                return measured ? (
                    <RevealSvg
                        key={l.id}
                        layer={l}
                        size={{ w: size.width, h: size.height }}
                        className={className}
                        drift={fx === 'live'}
                    />
                ) : (
                    <div
                        key={l.id}
                        data-layer-id={l.id}
                        className={cn(className, `show-reveal--${l.cover}`)}
                        style={{ clipPath: zoneClipPath(l.zone) }}
                    />
                );
            })}
        </div>
    );
}

function RevealSvg({
    layer,
    size,
    className,
    drift,
}: {
    layer: RevealLayer;
    size: Size;
    className: string;
    drift: boolean;
}) {
    const id = useId();

    const { w, h } = size;

    const { feather, bleed, region } = geometry(size);

    const fog = layer.cover === 'fog';

    if (fog && drift)
        return <FogDrift layer={layer} size={size} className={className} />;

    return (
        <svg
            data-layer-id={layer.id}
            className={className}
            width="100%"
            height="100%"
            viewBox={`0 0 ${w} ${h}`}
            preserveAspectRatio="none"
            aria-hidden
        >
            <defs>
                <filter id={`${id}f`} filterUnits="userSpaceOnUse" {...region}>
                    <feGaussianBlur stdDeviation={feather} />
                </filter>
                {/* Mask luminance falls toward the zone rim: cover alpha ~0.9 at the centre, ~0.75 at the edge. */}
                <radialGradient id={`${id}g`}>
                    <stop offset="0.3" stopColor="#fff" />
                    <stop offset="1" stopColor={fog ? '#d4d4d4' : '#dedede'} />
                </radialGradient>
                <mask id={`${id}m`} maskUnits="userSpaceOnUse" {...region}>
                    <path
                        d={zoneSvgPath(layer.zone, size, bleed)}
                        fill={`url(#${id}g)`}
                        filter={`url(#${id}f)`}
                    />
                </mask>
                {fog ? (
                    <filter id={`${id}n`} x="0" y="0" width="1" height="1">
                        {/* Frequency scales with the frame so a thumbnail shows the same cloud size as the stage. */}
                        <feTurbulence
                            type="fractalNoise"
                            baseFrequency={24 / Math.max(w, h)}
                            numOctaves={3}
                            seed={3}
                        />
                        <feColorMatrix type="matrix" values={FOG_TINT} />
                    </filter>
                ) : (
                    <filter id={`${id}n`} x="0" y="0" width="1" height="1">
                        <feTurbulence baseFrequency={0.9} numOctaves={1} />
                        <feColorMatrix type="matrix" values={GRAIN_GREY} />
                    </filter>
                )}
            </defs>
            <g mask={`url(#${id}m)`}>
                {fog ? (
                    <rect
                        x={-w * 0.1}
                        y={-h * 0.1}
                        width={w * 1.2}
                        height={h * 1.2}
                        filter={`url(#${id}n)`}
                    />
                ) : (
                    <>
                        <rect width={w} height={h} fill="#000" fillOpacity={0.92} />
                        <rect width={w} height={h} filter={`url(#${id}n)`} opacity={0.06} />
                    </>
                )}
            </g>
        </svg>
    );
}

// Live drift: mask and noise are rasterized once as images; only the noise layer's transform animates (compositor-only).
function FogDrift({
    layer,
    size,
    className,
}: {
    layer: RevealLayer;
    size: Size;
    className: string;
}) {
    const { w, h } = size;

    const mask = useMemo(() => {
        const { feather, bleed, region } = geometry({ w, h });

        const r = `x="${region.x}" y="${region.y}" width="${region.width}" height="${region.height}"`;

        return svgUrl(
            `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">` +
                `<filter id="f" filterUnits="userSpaceOnUse" ${r}><feGaussianBlur stdDeviation="${feather}"/></filter>` +
                `<radialGradient id="g"><stop offset="0.3" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="${FOG_EDGE_ALPHA}"/></radialGradient>` +
                `<path d="${zoneSvgPath(layer.zone, { w, h }, bleed)}" fill="url(#g)" filter="url(#f)"/></svg>`
        );
    }, [layer.zone, w, h]);

    // keyed on size only: a zone edit must not re-rasterize the large turbulence
    const noise = useMemo(() => {
        const nw = w * 1.2;

        const nh = h * 1.2;

        return svgUrl(
            `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${nw} ${nh}" preserveAspectRatio="none">` +
                `<filter id="n" x="0" y="0" width="1" height="1">` +
                `<feTurbulence type="fractalNoise" baseFrequency="${24 / Math.max(w, h)}" numOctaves="3" seed="3"/>` +
                `<feColorMatrix type="matrix" values="${FOG_TINT}"/></filter>` +
                `<rect width="${nw}" height="${nh}" filter="url(#n)"/></svg>`
        );
    }, [w, h]);

    return (
        <div
            data-layer-id={layer.id}
            data-fog-drift
            className={cn(className, 'overflow-hidden')}
            style={{
                maskImage: mask,
                WebkitMaskImage: mask,
                maskSize: '100% 100%',
                WebkitMaskSize: '100% 100%',
            }}
        >
            <div
                className="show-reveal-drift absolute -inset-[10%]"
                style={{ backgroundImage: noise, backgroundSize: '100% 100%' }}
            />
        </div>
    );
}

import type { CSSProperties } from 'react';

const stop = (offset: string, token: string) => (
    <stop
        offset={offset}
        style={{ stopColor: `var(--hud-act-${token})` } as CSSProperties}
    />
);

export function ActionButtonDefs() {
    return (
        <svg
            width="0"
            height="0"
            aria-hidden
            className="pointer-events-none absolute"
        >
            <defs>
                <linearGradient id="actBronze" x1="0" y1="0" x2="1" y2="1">
                    {stop('0', 'bronze-1')}
                    {stop('.35', 'bronze-2')}
                    {stop('.6', 'bronze-3')}
                    {stop('1', 'bronze-4')}
                </linearGradient>
                <linearGradient id="actGold" x1="0" y1="0" x2="0" y2="1">
                    {stop('0', 'gold-1')}
                    {stop('.5', 'gold-2')}
                    {stop('1', 'gold-3')}
                </linearGradient>
                <radialGradient id="actCore" cx=".5" cy=".5" r=".6">
                    {stop('0', 'core-1')}
                    {stop('.7', 'core-2')}
                    {stop('1', 'core-3')}
                </radialGradient>
                <radialGradient id="actCoreHot" cx=".5" cy=".5" r=".6">
                    {stop('0', 'hot-1')}
                    {stop('.7', 'hot-2')}
                    {stop('1', 'hot-3')}
                </radialGradient>
            </defs>
        </svg>
    );
}

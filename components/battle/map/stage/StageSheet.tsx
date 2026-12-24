import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

interface Props {
    /** Sheet pixels per stage pixel. */
    detail: number;
    /** Place among the stage layers: a scaled sheet is a stacking context of its own. */
    layer?: number;
    className?: string;
    children: ReactNode;
}

/** Lays its children out at the size of the working zoom: fixed pixels (rims, lines, labels) are not blown up by the camera. */
export function StageSheet({ detail, layer, className, children }: Props) {
    const side = `${detail * 100}%`;

    return (
        <div
            data-map-sheet
            className={cn('absolute top-0 left-0 origin-top-left', className)}
            style={{
                width: side,
                height: side,
                ...(detail !== 1 && {
                    transform: `scale(${1 / detail})`,
                    zIndex: layer,
                }),
            }}
        >
            {children}
        </div>
    );
}

import type { ReactNode } from 'react';

import type { Rect } from '@/lib/utils/show/layers/geometry';

export function ImageRectFrame({
    rect,
    children,
}: {
    rect: Rect;
    children: ReactNode;
}) {
    return (
        <div
            data-image-frame
            className="absolute"
            style={{
                left: rect.left,
                top: rect.top,
                width: rect.width,
                height: rect.height,
            }}
        >
            {children}
        </div>
    );
}

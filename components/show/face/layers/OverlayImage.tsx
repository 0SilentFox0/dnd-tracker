import Image from 'next/image';

import { cn } from '@/lib/utils';
import { clamp } from '@/lib/utils/common/clamp';
import { isSupabaseStorageUrl, toMediaUrl } from '@/lib/utils/common/image-url';
import type { SlideLayer } from '@/types/media/show-layers';

export function OverlayImage({
    layer,
    appear,
    exiting = false,
}: {
    layer: Extract<SlideLayer, { type: 'image' }>;
    appear: boolean;
    exiting?: boolean;
}) {
    const { box, src } = layer;

    return (
        <div
            data-layer-id={layer.id}
            className={cn(
                'absolute',
                exiting
                    ? 'motion-layer-exit'
                    : appear &&
                          layer.appear !== 'none' &&
                          `motion-layer-${layer.appear}`
            )}
            style={{
                left: `${box.x * 100}%`,
                top: `${box.y * 100}%`,
                width: `${box.w * 100}%`,
                height: `${box.h * 100}%`,
            }}
        >
            <Image
                src={toMediaUrl(src.url)}
                fill
                sizes={`${clamp(Math.ceil(box.w * 100), 1, 100)}vw`}
                unoptimized={!isSupabaseStorageUrl(src.url)}
                alt=""
                draggable={false}
                className="object-contain"
            />
        </div>
    );
}

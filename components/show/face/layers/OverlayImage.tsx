import Image from 'next/image';

import { cn } from '@/lib/utils';
import { isSupabaseStorageUrl, toMediaUrl } from '@/lib/utils/common/image-url';
import type { SlideLayer } from '@/types/show-layers';

export function OverlayImage({
    layer,
    appear,
}: {
    layer: Extract<SlideLayer, { type: 'image' }>;
    appear: boolean;
}) {
    const { box, src } = layer;

    return (
        <div
            data-layer-id={layer.id}
            className={cn(
                'absolute',
                appear && layer.appear !== 'none' && `motion-layer-${layer.appear}`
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
                sizes="30vw"
                unoptimized={!isSupabaseStorageUrl(src.url)}
                alt=""
                className="object-contain"
            />
        </div>
    );
}

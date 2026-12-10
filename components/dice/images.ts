import { toMediaUrl } from '@/lib/utils/common/image-url';

export function createImageCache(onLoad: (url: string) => void) {
    const images = new Map<string, HTMLImageElement | null>();

    return {
        get(url: string): HTMLImageElement | null {
            return images.get(url) ?? null;
        },
        preload(url: string) {
            if (images.has(url)) return;

            const img = new Image();

            images.set(url, null);
            img.crossOrigin = 'anonymous';
            img.onload = () => {
                if (!images.has(url)) return;

                images.set(url, img);
                onLoad(url);
            };
            img.onerror = () => {
                console.warn('dice image failed', url);
            };
            img.src = toMediaUrl(url);
        },
        dispose() {
            images.forEach((img) => {
                if (img) {
                    img.onload = null;
                    img.onerror = null;
                }
            });
            images.clear();
        },
    };
}

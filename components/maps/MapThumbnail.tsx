import Image from 'next/image';

export function MapThumbnail({ src }: { src: string | null | undefined }) {
    if (!src) return null;

    return (
        <div className="relative aspect-[16/9] w-full overflow-hidden rounded-md bg-black/30">
            <Image
                src={src}
                alt=""
                fill
                loading="lazy"
                sizes="(max-width: 640px) 100vw, 320px"
                className="object-cover"
            />
        </div>
    );
}

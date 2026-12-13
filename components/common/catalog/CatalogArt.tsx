import Image from 'next/image';

export function CatalogArt({ name, src }: { name?: string; src?: string }) {
    return (
        <Image
            src={src ?? `/catalog/${name}-banner.webp`}
            alt=""
            fill
            sizes="(min-width: 1200px) 1100px, 100vw"
            className="object-cover object-[center_40%]"
        />
    );
}

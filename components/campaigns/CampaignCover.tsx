import { OptimizedImage } from '@/components/common/entity/images/OptimizedImage';

const DEFAULT_CAMPAIGN_COVER = '/example-demo/maps/grove-cover.webp';

export function CampaignCover({
    src,
    name,
    width,
    height,
}: {
    src?: string | null;
    name?: string;
    width: number;
    height: number;
}) {
    const image = (url: string, fallback?: React.ReactNode) => (
        <OptimizedImage
            src={url}
            alt=""
            width={width}
            height={height}
            className="size-full object-cover"
            fallback={fallback}
        />
    );

    if (!src && name) {
        return (
            <div
                aria-hidden
                className="grid size-full place-items-center bg-linear-to-br from-hud-field via-hud-panel to-hud-line"
            >
                <span className="hud-sc text-5xl text-hud-muted">
                    {Array.from(name.trim())[0]?.toUpperCase() ?? ''}
                </span>
            </div>
        );
    }

    return image(src || DEFAULT_CAMPAIGN_COVER, image(DEFAULT_CAMPAIGN_COVER));
}

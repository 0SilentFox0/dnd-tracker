import { CampaignCover } from '@/components/campaigns/CampaignCover';

export function CampaignCardCover({
    src,
    name,
}: {
    src?: string | null;
    name?: string;
}) {
    return (
        <div className="relative h-[120px] overflow-hidden after:absolute after:inset-0 after:bg-linear-to-b after:from-transparent after:from-30% after:to-hud-panel">
            <CampaignCover src={src} name={name} width={700} height={280} />
        </div>
    );
}

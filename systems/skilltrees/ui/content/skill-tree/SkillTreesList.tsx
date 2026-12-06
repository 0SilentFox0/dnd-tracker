import { HudPage } from '@/components/hud/page';
import { OnboardingHint } from '@/components/onboarding/OnboardingHint';
import { SkillTreeEditor } from '@/systems/skilltrees/ui/content/skill-tree/editor';
import { SkillTreeTransferButtons } from '@/systems/skilltrees/ui/content/skill-tree/SkillTreeTransferButtons';

export function SkillTreesList({ campaignId }: { campaignId: string }) {
    return (
        <HudPage className="max-w-[1600px]">
            <OnboardingHint id="dm.skill-trees" className="mb-3" />
            <div className="mb-3">
                <SkillTreeTransferButtons campaignId={campaignId} />
            </div>
            <SkillTreeEditor campaignId={campaignId} />
        </HudPage>
    );
}

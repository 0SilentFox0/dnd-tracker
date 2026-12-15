import { Bone } from '@/components/common/skeleton';
import { FormPageSkeleton } from '@/components/common/skeleton/FormPageSkeleton';

/** Mirrors `BattleSetupForm`: narrow page, details header, three tabs, back link, buttons in the header */
export function BattleSetupSkeleton() {
    return (
        <FormPageSkeleton
            width="narrow"
            layout="tabs"
            tabs={3}
            actions={3}
            actionsInHead
            chrome={{ back: true }}
            panel={{ sections: 1 }}
            intro={
                <div className="space-y-2 px-4 pb-3">
                    <Bone className="h-10 w-full" />
                    <Bone className="h-4 w-2/3" />
                </div>
            }
        />
    );
}

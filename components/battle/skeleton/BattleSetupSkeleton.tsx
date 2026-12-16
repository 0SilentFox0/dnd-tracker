import { BATTLE_SETUP_PAGE_CLASS } from '@/components/battle/setup/form/battle-form-tabs';
import { Bone } from '@/components/common/skeleton';
import { FormPageSkeleton } from '@/components/common/skeleton/FormPageSkeleton';

/** Mirrors `BattleSetupForm`: narrow page, name field, four tabs, back link, buttons in the header (create has an extra start button) */
export function BattleSetupSkeleton({ edit = false }: { edit?: boolean }) {
    return (
        <FormPageSkeleton
            shape={{ width: 'narrow', layout: 'tabs', stretchTabs: true }}
            className={BATTLE_SETUP_PAGE_CLASS}
            tabs={4}
            actions={edit ? 2 : 3}
            chrome={{ back: true, actionsInHead: true }}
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

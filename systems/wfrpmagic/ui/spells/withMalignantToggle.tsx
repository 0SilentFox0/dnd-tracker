import { MalignantToggle } from '@/systems/wfrpmagic/ui/spells/MalignantToggle';

import type {
    SystemBattleUi,
    SystemConditionsDialogProps,
} from '@/components/systems/types';

export const withMalignantToggle = (
    Base: NonNullable<SystemBattleUi['ConditionsDialog']>
) =>
    function ConditionsDialogWithMalignant(props: SystemConditionsDialogProps) {
        return (
            <Base {...props}>
                {props.children}
                {props.participant && (
                    <MalignantToggle participant={props.participant} />
                )}
            </Base>
        );
    };

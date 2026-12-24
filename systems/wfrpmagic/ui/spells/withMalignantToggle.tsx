import type {
    SystemBattleUi,
    SystemConditionsDialogProps,
} from '@/components/systems/types';
import { MalignantToggle } from '@/systems/wfrpmagic/ui/spells/MalignantToggle';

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

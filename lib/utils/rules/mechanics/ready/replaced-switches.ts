import { READY_MECHANICS } from './catalog';
import { READY_MECHANIC_IDS } from './ids';

/** Keys of the `actions` section that switched the modules ready mechanics replaced */
export const replacedActionSwitches = (): string[] =>
    READY_MECHANIC_IDS.flatMap((id) => {
        const { replaces } = READY_MECHANICS[id];

        return replaces ? [replaces.switchedBy.slice('actions.'.length)] : [];
    });

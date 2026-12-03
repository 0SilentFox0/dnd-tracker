'use client';

import { useState } from 'react';

export function useMyTurnDialogs() {
    const [channelOpen, setChannelOpen] = useState(false);

    const [bonusOpen, setBonusOpen] = useState(false);

    const [abilityOpen, setAbilityOpen] = useState(false);

    const [coreOpen, setCoreOpen] = useState(false);

    const [gearOpen, setGearOpen] = useState(false);

    const [actionsOpen, setActionsOpen] = useState(false);

    const run = (open: () => void) => {
        setActionsOpen(false);

        open();
    };

    return {
        dialogs: {
            channel: { open: channelOpen, set: setChannelOpen },
            bonus: { open: bonusOpen, set: setBonusOpen },
            ability: { open: abilityOpen, set: setAbilityOpen },
            core: { open: coreOpen, set: setCoreOpen },
            gear: { open: gearOpen, set: setGearOpen },
            actions: { open: actionsOpen, set: setActionsOpen },
        },
        run,
    };
}

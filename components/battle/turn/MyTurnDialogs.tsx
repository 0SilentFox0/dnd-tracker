'use client';

import dynamic from 'next/dynamic';

import { useSystemBattleUi } from '@/components/battle/use-system-battle-ui';
import type { useMyTurn } from '@/lib/hooks/battle';
import type { BattleParticipant } from '@/types/battle';

const AttackWizard = dynamic(
    () =>
        import('@/components/battle/wizards/AttackWizard').then(
            (m) => m.AttackWizard
        ),
    { ssr: false }
);

const SpellBook = dynamic(
    () =>
        import('@/components/battle/wizards/SpellBook').then(
            (m) => m.SpellBook
        ),
    { ssr: false }
);

const CoreActionsDialog = dynamic(
    () =>
        import('@/components/battle/turn/CoreActionsDialog').then(
            (m) => m.CoreActionsDialog
        ),
    { ssr: false }
);

const GearDialog = dynamic(
    () =>
        import('@/components/battle/turn/GearDialog').then((m) => m.GearDialog),
    { ssr: false }
);

const BonusActionPicker = dynamic(
    () =>
        import('@/components/battle/wizards/BonusActionPicker').then(
            (m) => m.BonusActionPicker
        ),
    { ssr: false }
);

type MyTurn = ReturnType<typeof useMyTurn>;

export function MyTurnDialogs({
    hero,
    wizards: { attack, book },
    dialogs,
    onDone,
    gates,
}: {
    hero: BattleParticipant;
    wizards: Pick<MyTurn, 'attack' | 'book'>;
    dialogs: MyTurn['dialogs'];
    onDone: () => void;
    gates: { channel: boolean; gear: boolean; bonus: boolean; core: boolean };
}) {
    const systemUi = useSystemBattleUi();

    return (
        <>
            <AttackWizard wizard={attack} />
            <SpellBook book={book} />
            {gates.channel && systemUi.ChannelDialog && (
                <systemUi.ChannelDialog
                    hero={hero}
                    open={dialogs.channel.open}
                    onClose={() => dialogs.channel.set(false)}
                    onDone={onDone}
                />
            )}
            {gates.core && (
                <CoreActionsDialog
                    participant={hero}
                    open={dialogs.core.open}
                    onOpenChange={dialogs.core.set}
                    onDone={onDone}
                />
            )}
            {gates.gear && (
                <GearDialog
                    participant={hero}
                    open={dialogs.gear.open}
                    onOpenChange={dialogs.gear.set}
                    onDone={onDone}
                />
            )}
            {gates.bonus && (
                <BonusActionPicker
                    participant={hero}
                    open={dialogs.bonus.open}
                    onOpenChange={dialogs.bonus.set}
                    onDone={onDone}
                    onOffHand={() =>
                        attack.actions.open(undefined, undefined, {
                            offHand: true,
                        })
                    }
                />
            )}
            <BonusActionPicker
                participant={hero}
                trigger="action"
                open={dialogs.ability.open}
                onOpenChange={dialogs.ability.set}
                onDone={onDone}
            />
        </>
    );
}

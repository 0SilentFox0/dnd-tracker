import type {
    DiceRollGroup,
    DieSides,
    RolledDie,
} from '@/types/battle-actions';

const SIDES = new Set<number>([4, 6, 8, 10, 12, 20]);

const isSides = (n: number): n is DieSides => SIDES.has(n);

export function attackDiceRolls(input: {
    attackerId: string;
    targetId: string;
    /** The attack die of the system */
    sides: number;
    d20: number;
    d20Server?: boolean;
    second?: { value: number; serverRolled: boolean };
    chosenD20?: number;
    damage: number[];
    slots: number[];
    damageServerFrom?: number;
}): DiceRollGroup[] {
    const { attackerId: rollerId, targetId, second } = input;

    const firstChosen = !!second && input.chosenD20 === input.d20;

    const { sides } = input;

    const thrown: RolledDie[] = [];

    if (isSides(sides)) {
        thrown.push({
            sides,
            value: input.d20,
            ...(firstChosen && { chosen: true }),
            ...(input.d20Server && { server: true }),
        });

        if (second)
            thrown.push({
                sides,
                value: second.value,
                ...(!firstChosen && { chosen: true }),
                ...(second.serverRolled && { server: true }),
            });
    }

    const damage = input.damage.flatMap((value, i): RolledDie[] => {
        const sides = input.slots[i];

        if (
            sides === undefined ||
            !isSides(sides) ||
            value < 1 ||
            value > sides
        )
            return [];

        return [
            {
                sides,
                value,
                ...(input.damageServerFrom !== undefined &&
                    i >= input.damageServerFrom && { server: true }),
            },
        ];
    });

    return [
        ...(thrown.length > 0
            ? [{ kind: 'attack' as const, rollerId, targetId, dice: thrown }]
            : []),
        ...(damage.length > 0
            ? [{ kind: 'damage' as const, rollerId, targetId, dice: damage }]
            : []),
    ];
}

export function spellDiceRolls(input: {
    casterId: string;
    sides: number;
    rolls: number[];
    heal: boolean;
    /** The save die of the system */
    saveSides: number;
    saves: Array<{ participantId: string; roll: number; autoFail?: boolean }>;
    presetSaveIds: ReadonlySet<string>;
}): DiceRollGroup[] {
    const { sides, saveSides } = input;

    const power: DiceRollGroup[] =
        isSides(sides) && input.rolls.length > 0
            ? [
                  {
                      kind: input.heal ? 'heal' : 'damage',
                      rollerId: input.casterId,
                      dice: input.rolls.map((value) => ({ sides, value })),
                  },
              ]
            : [];

    const saves = isSides(saveSides)
        ? input.saves
              .filter((s) => !s.autoFail)
              .map(
                  (s): DiceRollGroup => ({
                      kind: 'save',
                      rollerId: s.participantId,
                      dice: [
                          {
                              sides: saveSides,
                              value: s.roll,
                              ...(!input.presetSaveIds.has(s.participantId) && {
                                  server: true,
                              }),
                          },
                      ],
                  })
              )
        : [];

    return [...power, ...saves];
}

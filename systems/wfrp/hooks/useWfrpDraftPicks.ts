import { useCallback, useMemo, useState } from 'react';

import {
    type CareerMode,
    STAT_COUNT,
    type StatsMode,
} from './draft-form-helpers';
import { useWfrpCanonPicks } from './creation/useWfrpCanonPicks';

import {
    type CanonPicks,
    type CreationPicks,
    type CreationRolls,
    DISTRIBUTION_CAP,
} from '@/systems/wfrp/rules/creation';

const NO_BONUS: NonNullable<CanonPicks['distribution']> = {};

function statsPicks(
    mode: StatsMode,
    {
        points,
        statRolls,
        arranged,
    }: Record<'points' | 'statRolls' | 'arranged', number[]>
): CreationPicks['stats'] {
    if (mode === 'free') return { mode: 'free', points };

    return mode === 'rearranged'
        ? { mode: 'rearranged', rolls: statRolls, arranged }
        : { mode: 'rolled', rolls: statRolls };
}

function careerIdForMode(
    mode: CareerMode,
    prev: string | undefined,
    rolls: CreationRolls['careerRolls']
) {
    if (mode === 'rolled') return rolls[0]?.careerId;

    if (mode === 'choice')
        return rolls.some((r) => r.careerId === prev) ? prev : undefined;

    return prev;
}

export function useWfrpDraftPicks({
    canon = false,
    firstSpeciesId,
}: { canon?: boolean; firstSpeciesId?: string } = {}) {
    const [speciesId, setSpeciesId] = useState<string>();

    if (!speciesId && firstSpeciesId) setSpeciesId(firstSpeciesId);

    const [careerMode, setCareerModeState] = useState<CareerMode>('rolled');

    const [careerId, setCareerId] = useState<string>();

    const [careerRolls, setCareerRolls] = useState<
        CreationRolls['careerRolls']
    >([]);

    const [statsMode, setStatsMode] = useState<StatsMode>('rolled');

    const [statRolls, setStatRolls] = useState<number[]>([]);

    const [arranged, setArranged] = useState<number[]>([]);

    const [points, setPoints] = useState<number[]>(() =>
        Array.from({ length: STAT_COUNT }, () => 10)
    );

    const [rolledTalents, setRolledTalents] = useState<string[]>([]);

    const canonPicks = useWfrpCanonPicks(careerId);

    // free points carry no career bonus, a rolled mode gives it back
    const distribution = DISTRIBUTION_CAP[statsMode]
        ? canonPicks.distribution
        : NO_BONUS;

    const picks = useMemo<CreationPicks>(
        () => ({
            career: { mode: careerMode, careerId: careerId ?? '' },
            stats: statsPicks(statsMode, { points, statRolls, arranged }),
            talents: rolledTalents,
            ...(canon && { canon: { ...canonPicks.picks, distribution } }),
        }),
        [
            canon,
            canonPicks.picks,
            distribution,
            careerMode,
            careerId,
            statsMode,
            points,
            statRolls,
            arranged,
            rolledTalents,
        ]
    );

    const canonReset = canonPicks.reset;

    const selectSpecies = useCallback(
        (raceId: string) => {
            if (raceId === speciesId) return;

            setSpeciesId(raceId);
            setCareerId(undefined);
            setCareerRolls([]);
            setStatRolls([]);
            setArranged([]);
            setRolledTalents([]);
            canonReset();
        },
        [speciesId, canonReset]
    );

    const setCareerMode = useCallback(
        (mode: CareerMode) => {
            setCareerModeState(mode);
            setCareerId((prev) => careerIdForMode(mode, prev, careerRolls));
        },
        [careerRolls]
    );

    const swap = useCallback(
        (i: number, j: number) =>
            setArranged((prev) =>
                prev.map((v, k) => (k === i ? prev[j] : k === j ? prev[i] : v))
            ),
        []
    );

    const setPoint = useCallback(
        (i: number, v: number) =>
            setPoints((prev) => prev.map((p, k) => (k === i ? v : p))),
        []
    );

    return {
        picks,
        speciesId,
        selectSpecies,
        career: {
            mode: careerMode,
            setMode: setCareerMode,
            id: careerId,
            setId: setCareerId,
            rolls: careerRolls,
            setRolls: setCareerRolls,
        },
        stats: {
            mode: statsMode,
            setMode: setStatsMode,
            rolls: statRolls,
            setRolls: setStatRolls,
            arranged,
            setArranged,
            points,
            swap,
            setPoint,
        },
        talents: { rolled: rolledTalents, set: setRolledTalents },
        canon: { ...canonPicks, distribution },
    };
}

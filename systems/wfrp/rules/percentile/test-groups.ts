export const WFRP_TEST_GROUPS = {
    magick: 'magick',
    resistMagic: 'resistMagic',
    corruption: 'corruption',
    fear: 'fear',
    resistPoison: 'resistPoison',
    resistDisease: 'resistDisease',
} as const;

export const isTestGroup = (v: string): boolean =>
    (Object.values(WFRP_TEST_GROUPS) as string[]).includes(v);

const DECLARED_SITUATIONS = [
    'begging',
    'identifyCoins',
    'runJump',
    'ownCause',
    'lieAboutCause',
    'hearing',
    'smell',
    'taste',
    'touch',
    'inCombat',
    'river',
    'longJourney',
    'acrobatics',
    'wilderness',
    'resistInfluence',
    'crowd',
    'nobles',
    'atSea',
    'talkOutOfTrouble',
    'spoiledFood',
    'arguingCase',
    'cheating',
    'delicateWork',
    'attracted',
    'falling',
    'escapeBonds',
    'appeaseSuperior',
    'repair',
    'cold',
] as const;

export const WFRP_SITUATIONS: readonly string[] = [
    ...Object.values(WFRP_TEST_GROUPS),
    ...DECLARED_SITUATIONS,
];

/** `magick` and `corruption` are set by the engine only, never declared on a sheet */
export const SHEET_SITUATIONS: readonly string[] = WFRP_SITUATIONS.filter(
    (s) => s !== WFRP_TEST_GROUPS.magick && s !== WFRP_TEST_GROUPS.corruption
);

export const isSituation = (v: string): boolean => WFRP_SITUATIONS.includes(v);

export const situationMatches = (
    when: string | undefined,
    ref: {
        groups?: readonly string[];
        situations?: readonly string[];
    }
): boolean =>
    !when || !!ref.groups?.includes(when) || !!ref.situations?.includes(when);

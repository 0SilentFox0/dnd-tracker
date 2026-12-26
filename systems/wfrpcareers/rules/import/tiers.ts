import words from './careers-words.json';

export const CAREER_TIER_COUNT = 4;

export const CAREER_TIER_PARTS = [
    'name',
    'status',
    'earningSkill',
    'characteristics',
    'skills',
    'talents',
    'trappings',
] as const;

export type CareerTierPart = (typeof CAREER_TIER_PARTS)[number];

export const careerTierKey = (n: number, part: CareerTierPart) =>
    `tier${n}_${part}`;

export const careerTierAliases = () =>
    Object.fromEntries(
        Array.from({ length: CAREER_TIER_COUNT }, (_, i) => i + 1).flatMap(
            (n) =>
                CAREER_TIER_PARTS.map(
                    (part) =>
                        [
                            careerTierKey(n, part),
                            [
                                `${words.tierWords[0]} ${n}: ${words.tierPartWords[part][0]}`,
                                `${words.tierWords[1]} ${n} ${words.tierPartWords[part][1]}`,
                            ],
                        ] as const
                )
        )
    );

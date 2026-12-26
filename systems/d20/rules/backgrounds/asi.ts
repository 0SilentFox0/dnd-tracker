import { readChoices } from '@/systems/d20/rules/choices/definitions/read';

export const backgroundAsiRules = (raw: unknown) =>
    readChoices(raw)
        .filter((c) => c.kind === 'abilityScore' || c.kind === 'feat')
        .map(
            ({
                id,
                kind,
                level,
                count,
                points,
                abilities,
                max,
                maxPerAbility,
                featTypes,
            }) => ({
                id,
                kind,
                level,
                count,
                points,
                abilities,
                max,
                maxPerAbility,
                featTypes,
            })
        );

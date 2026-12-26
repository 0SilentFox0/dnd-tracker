const stablePart = (value: string) => encodeURIComponent(value);

export const grantKey = (
    source: string,
    choiceId: string,
    optionId: string | undefined,
    spellId: string
) => {
    const separator = source.indexOf(':');

    const sourcePrefix =
        separator < 0
            ? stablePart(source)
            : `${source.slice(0, separator)}:${stablePart(source.slice(separator + 1))}`;

    const suffix = [choiceId, optionId, spellId]
        .filter((part): part is string => !!part)
        .map(stablePart)
        .join(':');

    return `${sourcePrefix}:${suffix}`;
};

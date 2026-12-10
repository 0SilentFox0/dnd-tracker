type Schema = Record<string, unknown>;
type Members = Array<{ properties: Schema; required?: unknown }>;

const MIN_MEMBERS = 3;

const FACTORABLE_KEYS = new Set(['type', 'properties', 'required']);

const isPlainObjectMember = (m: unknown): m is Members[number] => {
    const s = m as Schema;

    return (
        !!s &&
        s.type === 'object' &&
        !!s.properties &&
        typeof s.properties === 'object' &&
        Object.keys(s).every((key) => FACTORABLE_KEYS.has(key)) &&
        !JSON.stringify(s).includes('"additionalProperties":false')
    );
};

const sameJson = (a: unknown, b: unknown) =>
    JSON.stringify(a) === JSON.stringify(b);

const commonProperties = (members: Members): Schema => {
    const [first, ...rest] = members;

    return Object.fromEntries(
        Object.entries(first.properties).filter(([key, value]) =>
            rest.every(
                (m) => key in m.properties && sameJson(m.properties[key], value)
            )
        )
    );
};

const rewriteMember = (
    m: Members[number],
    common: Schema,
    baseRef: string
): Schema => {
    const rest = Object.fromEntries(
        Object.entries(m.properties).filter(([key]) => !(key in common))
    );

    return {
        allOf: [
            { $ref: baseRef },
            {
                type: 'object',
                ...(Object.keys(rest).length ? { properties: rest } : {}),
                ...(m.required ? { required: m.required } : {}),
            },
        ],
    };
};

export function factorOneOf(
    schemas: Record<string, Schema>,
    opts: { prefix: string } = { prefix: '#/components/schemas/' }
): Record<string, Schema> {
    const out: Record<string, Schema> = { ...schemas };

    for (const [id, schema] of Object.entries(schemas)) {
        const oneOf = schema.oneOf;

        if (
            !Array.isArray(oneOf) ||
            oneOf.length < MIN_MEMBERS ||
            !oneOf.every(isPlainObjectMember)
        )
            continue;

        const members = oneOf as Members;

        const common = commonProperties(members);

        if (!Object.keys(common).length) continue;

        const base: Schema = { type: 'object', properties: common };

        const baseId = `${id}.Base`;

        if (baseId in schemas) continue;

        const factored = {
            ...schema,
            oneOf: members.map((m) =>
                rewriteMember(m, common, `${opts.prefix}${baseId}`)
            ),
        };

        const saving =
            JSON.stringify(schema).length -
            JSON.stringify(factored).length -
            JSON.stringify(base).length;

        if (saving <= 0) continue;

        out[id] = factored;
        out[baseId] = base;
    }

    return out;
}

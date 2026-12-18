const BUILTINS = new Set(
    (
        'radians degrees sin cos tan asin acos atan sinh cosh tanh pow exp log exp2 log2 sqrt inversesqrt abs sign floor ceil fract mod min max clamp mix step smoothstep ' +
        'length distance dot cross normalize reflect refract fwidth dFdx dFdy texture texelFetch textureSize textureLod transpose inverse round trunc isnan isinf ' +
        'float int uint bool vec2 vec3 vec4 ivec2 ivec3 ivec4 mat2 mat3 mat4 if for while return else main'
    ).split(' '),
);

const strip = (src: string): string => src.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');

/** Names called but never defined, and ALL_CAPS tokens used but never `#define`d or declared. Catches what a GL compile would reject for a missing include. */
export function undefinedGlslSymbols(source: string): string[] {
    const src = strip(source);

    const defined = new Set<string>();

    for (const m of src.matchAll(/^\s*#define\s+(\w+)/gm)) defined.add(m[1]);

    for (const m of src.matchAll(/\b(?:float|int|vec[234]|mat[234]|bool|void)\s+(\w+)\s*\(/g)) defined.add(m[1]);

    const calls = new Set<string>();

    for (const m of src.matchAll(/\b([A-Za-z_]\w*)\s*\(/g)) calls.add(m[1]);

    const missing = [...calls].filter((n) => !defined.has(n) && !BUILTINS.has(n));

    const decl = new Set<string>();

    for (const m of src.matchAll(/\b(?:uniform|in|out|const)\s+(?:\w+\s+)*?(\w+)\s*[;=]/g)) decl.add(m[1]);

    for (const m of src.matchAll(/\b(?:float|int|vec[234]|bool)\s+([A-Z][A-Z0-9_]*)\b/g)) decl.add(m[1]);

    const caps = new Set<string>();

    for (const m of src.matchAll(/\b([A-Z][A-Z0-9_]{2,})\b/g)) caps.add(m[1]);

    return [...missing, ...[...caps].filter((n) => !defined.has(n) && !decl.has(n))];
}

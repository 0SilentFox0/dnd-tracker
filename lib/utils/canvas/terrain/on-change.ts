/** `build` that runs only when one of its arguments is another value than the last time. */
export function onChange<A extends readonly unknown[]>(build: (...args: A) => void): (...args: A) => void {
    let last: A | null = null;

    return (...args) => {
        if (last?.every((value, i) => Object.is(value, args[i]))) return;

        last = args;
        build(...args);
    };
}

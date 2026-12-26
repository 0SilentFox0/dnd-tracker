const STRIP_ATTRIBS = [
    { name: 'pos', size: 2 },
    { name: 'lc', size: 3 },
] as const;

/** Floats per vertex of a path strip mesh. */
export const STRIP_STRIDE = STRIP_ATTRIBS.reduce((sum, a) => sum + a.size, 0);

/** The vertex buffer of a path strip; `bind` lays it out for a program. */
export function createStripBuffer(gl: WebGL2RenderingContext) {
    const vao = gl.createVertexArray();

    const buf = gl.createBuffer();

    const bind = (next: WebGLProgram) => {
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);

        let offset = 0;

        for (const { name, size } of STRIP_ATTRIBS) {
            const loc = gl.getAttribLocation(next, name);

            gl.enableVertexAttribArray(loc);
            gl.vertexAttribPointer(
                loc,
                size,
                gl.FLOAT,
                false,
                STRIP_STRIDE * 4,
                offset * 4
            );
            offset += size;
        }

        gl.bindVertexArray(null);
    };

    return { vao, buf, bind };
}

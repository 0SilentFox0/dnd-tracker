/** Must match the perspective of the turn in book.css */
const PERSPECTIVE = 4500;

/** How high the turning sheet rises above the book by perspective */
export function roomAbove(height: number, pageWidth: number) {
    const k = (0.72 * pageWidth) / (PERSPECTIVE - pageWidth);

    return Math.ceil((height * k) / (2 + k)) + 8;
}

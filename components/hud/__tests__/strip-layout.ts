import { vi } from 'vitest';

/** The test DOM has no layout: a 200px strip with 600px of content, its active item sits at 400px */
export function stubStripLayout(isActive: (el: HTMLElement) => boolean) {
    const ofActive = (value: number) =>
        function (this: HTMLElement) {
            return isActive(this) ? value : 0;
        };

    vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(
        ofActive(400)
    );
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(
        ofActive(100)
    );
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(200);
    vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(600);
}

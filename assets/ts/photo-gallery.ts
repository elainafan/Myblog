import StackGallery from 'ts/gallery';

export function setupPhotoGallery(gallery: HTMLElement, signal: AbortSignal) {
    const figures = Array.from(gallery.querySelectorAll<HTMLElement>('figure.photo-tile'));
    if (!figures.length) return;

    for (let i = figures.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [figures[i], figures[j]] = [figures[j], figures[i]];
    }
    gallery.replaceChildren(...figures);
    const viewer = new StackGallery(gallery, signal);
    let repeat: HTMLElement | undefined;
    let frame = 0;

    // Keep the two masonry layouts identical so the scroll position can wrap
    // without rebalancing columns or appending an unbounded number of tiles.
    function updateLoop() {
        frame = 0;
        const bounds = gallery.getBoundingClientRect();
        if (bounds.height <= window.innerHeight) return;
        if (!repeat && bounds.bottom < window.innerHeight * 2.25) {
            repeat = gallery.cloneNode(true) as HTMLElement;
            repeat.removeAttribute('id');
            repeat.setAttribute('aria-hidden', 'true');
            repeat.querySelectorAll<HTMLAnchorElement>('figure.photo-tile a').forEach((link, index) => {
                link.tabIndex = -1;
                link.addEventListener('click', event => {
                    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
                    if (viewer.open(index, link)) event.preventDefault();
                }, { signal });
            });
            gallery.after(repeat);
        }
        if (repeat) {
            const nextTop = repeat.getBoundingClientRect().top;
            if (nextTop <= 0) {
                window.scrollBy({ top: bounds.top - nextTop, behavior: 'instant' });
            }
        }
    }

    function scheduleUpdate() {
        if (!frame) frame = requestAnimationFrame(updateLoop);
    }
    window.addEventListener('scroll', scheduleUpdate, { passive: true, signal });
    window.addEventListener('resize', scheduleUpdate, { signal });
    signal.addEventListener('abort', () => {
        cancelAnimationFrame(frame);
        repeat?.remove();
    }, { once: true });
    scheduleUpdate();
}

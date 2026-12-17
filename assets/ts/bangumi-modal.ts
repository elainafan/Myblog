export function setupBangumiModal(root: HTMLElement, signal: AbortSignal) {
    const modal = root.querySelector<HTMLDialogElement>('[data-bangumi-modal]');
    if (!modal) return;
    const closeButton = modal.querySelector<HTMLButtonElement>('[data-bangumi-modal-close]')!;
    const cover = modal.querySelector<HTMLElement>('[data-bangumi-modal-cover]')!;
    const title = modal.querySelector<HTMLElement>('[data-bangumi-modal-title]')!;
    const meta = modal.querySelector<HTMLElement>('[data-bangumi-modal-meta]')!;
    const comment = modal.querySelector<HTMLElement>('[data-bangumi-modal-comment]')!;
    const link = modal.querySelector<HTMLAnchorElement>('[data-bangumi-modal-link]')!;
    let activeCard: HTMLAnchorElement | null = null;
    let opener: HTMLAnchorElement | null = null;
    let bodyOverflow = '';
    let rootOverflow = '';

    function display(card: HTMLAnchorElement) {
        activeCard = card;
        const data = card.dataset;
        title.textContent = data.bangumiTitle || card.textContent?.trim() || 'Untitled';
        meta.textContent = [
            data.bangumiYear,
            Number(data.bangumiRate) > 0 ? `我的评分 ${data.bangumiRate}` : '',
            Number(data.bangumiSiteScore) > 0 ? `Bangumi ${data.bangumiSiteScore}` : '',
            Number(data.bangumiRank) > 0 ? `#${data.bangumiRank}` : '',
            data.bangumiProgress
        ].filter(Boolean).join(' · ');
        comment.textContent = data.bangumiComment || '暂无短评。';
        link.href = card.href;

        cover.replaceChildren();
        if (data.bangumiCover) {
            const image = new Image();
            image.referrerPolicy = 'no-referrer';
            image.alt = title.textContent;
            image.src = data.bangumiCover;
            cover.appendChild(image);
        }
    }

    function close(restoreFocus = true) {
        if (!activeCard) return;
        modal.close();
        modal.hidden = true;
        document.body.style.overflow = bodyOverflow;
        document.documentElement.style.overflow = rootOverflow;
        if (restoreFocus && opener?.isConnected) opener.focus({ preventScroll: true });
        opener = activeCard = null;
    }

    root.addEventListener('click', event => {
        if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
            event.shiftKey || event.altKey || !(event.target instanceof Element)) return;
        const card = event.target.closest<HTMLAnchorElement>('[data-bangumi-card]');
        if (!card || !modal.showModal) return;
        event.preventDefault();
        opener = card;
        bodyOverflow = document.body.style.overflow;
        rootOverflow = document.documentElement.style.overflow;
        display(card);
        modal.hidden = false;
        modal.showModal();
        document.documentElement.style.overflow = 'hidden';
        document.body.style.overflow = 'hidden';
        closeButton.focus({ preventScroll: true });
    }, { signal });

    closeButton.addEventListener('click', () => close(), { signal });
    modal.addEventListener('click', event => {
        if (event.target === modal) close();
    }, { signal });
    modal.addEventListener('cancel', event => {
        event.preventDefault();
        close();
    }, { signal });
    modal.addEventListener('keydown', event => {
        if (event.key === 'Tab') {
            const first = event.shiftKey ? link : closeButton;
            const last = event.shiftKey ? closeButton : link;
            if (document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
            return;
        }
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        const cards = Array.from(root.querySelectorAll<HTMLAnchorElement>(
            '[data-bangumi-panel]:not([hidden]) [data-bangumi-card]:not(.is-hidden)'
        ));
        if (!activeCard || cards.length < 2) return;
        const offset = event.key === 'ArrowLeft' ? -1 : 1;
        display(cards[(cards.indexOf(activeCard) + offset + cards.length) % cards.length]);
    }, { signal });
    signal.addEventListener('abort', () => close(false), { once: true });
}

function setupFriendCircle() {
    const root = document.querySelector<HTMLElement>('[data-friend-circle]');
    if (!root || root.dataset.fcReady) return;
    root.dataset.fcReady = 'true';
    const search = root.querySelector<HTMLInputElement>('[data-fc-search]')!;
    const friend = root.querySelector<HTMLSelectElement>('[data-fc-friend]')!;
    const list = root.querySelector<HTMLElement>('[data-fc-list]');
    const items = [...root.querySelectorAll<HTMLElement>('[data-fc-item]')];
    const empty = root.querySelector('[data-fc-empty]');
    const more = root.querySelector('[data-fc-more]');
    const count = root.querySelector('[data-fc-count]');
    const pageSize = Number(list?.dataset.pageSize || 8);
    let visibleLimit = pageSize;

    const matchedItems = () => {
        const keyword = (search.value || '').trim().toLowerCase();
        const selected = friend.value || '';
        return items.filter((item) => {
            const okFriend = !selected || item.dataset.friend === selected;
            const okText = !keyword || (item.dataset.text || '').toLowerCase().includes(keyword);
            return okFriend && okText;
        });
    };

    const apply = () => {
        const matched = matchedItems();
        items.forEach((item) => {
            item.classList.add('is-hidden');
        });
        matched.slice(0, visibleLimit).forEach((item) => {
            item.classList.remove('is-hidden');
        });

        const shown = Math.min(visibleLimit, matched.length);
        if (empty) empty.classList.toggle('is-hidden', matched.length !== 0);
        if (more) more.classList.toggle('is-hidden', shown >= matched.length);
        if (count) count.textContent = matched.length ? `已显示 ${shown} / ${matched.length}` : '';
    };

    const resetAndApply = () => {
        visibleLimit = pageSize;
        apply();
    };

    search.addEventListener('input', resetAndApply);
    friend.addEventListener('change', resetAndApply);
    if (more) {
        more.addEventListener('click', () => {
            visibleLimit += pageSize;
            apply();
        });
    }
    apply();
}

// This script travels with the page fragment, including in tabs opened before a deploy.
setupFriendCircle();

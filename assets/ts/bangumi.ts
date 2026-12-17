import { setupBangumiModal } from 'ts/bangumi-modal';
import { setupRandomRecommendation } from 'ts/bangumi-random';

export function setupBangumiCollection(signal: AbortSignal) {
    const roots = document.querySelectorAll<HTMLElement>('.bangumi-page');

    roots.forEach(root => {
        if (root.dataset.bangumiEnhanced === 'true') return;
        root.dataset.bangumiEnhanced = 'true';

        const tabs = root.querySelectorAll('[data-bangumi-tab]') as NodeListOf<HTMLButtonElement>;
        const panels = root.querySelectorAll('[data-bangumi-panel]') as NodeListOf<HTMLElement>;
        const searchInput = root.querySelector('[data-bangumi-search]') as HTMLInputElement;
        if (!tabs.length || !panels.length) return;

        const getActivePanel = () => Array.from(panels).find(panel => !panel.hidden) || null;

        const activatePanel = (name: string) => {
            tabs.forEach(tab => {
                tab.setAttribute('aria-pressed', String(tab.dataset.bangumiTab === name));
            });

            panels.forEach(panel => {
                panel.hidden = panel.dataset.bangumiPanel !== name;
            });

            const activePanel = getActivePanel();
            if (!activePanel) return;
            activePanel.dataset.bangumiSearch = searchInput?.value || '';
            renderPanel(activePanel);
        };

        const renderPanel = (panel: HTMLElement) => {
            const grid = panel.querySelector('[data-bangumi-grid]') as HTMLElement;
            if (!grid) return;

            const cards = Array.from(grid.querySelectorAll('[data-bangumi-card]')) as HTMLElement[];
            const initial = Number(panel.dataset.bangumiInitial || 0);
            const mode = panel.dataset.bangumiView || 'rating';
            const query = normalizeBangumiSearch(panel.dataset.bangumiSearch || '');
            const limit = Number(panel.dataset.bangumiVisibleCount || (initial > 0 ? initial : cards.length));
            const sortedCards = sortBangumiCards(cards, mode);
            let matchedCount = 0;

            grid.querySelectorAll('.bangumi-year-divider').forEach(divider => divider.remove());

            let currentYear = '';
            sortedCards.forEach(card => {
                const matched = matchesBangumiSearch(card, query);
                const visible = matched && (Boolean(query) || initial === 0 || matchedCount < limit);
                if (matched) matchedCount++;
                card.classList.toggle('is-hidden', !visible);

                if (mode === 'year' && visible) {
                    const year = card.dataset.bangumiYear || '未知年份';
                    if (year !== currentYear) {
                        const divider = document.createElement('div');
                        divider.className = 'bangumi-year-divider';
                        divider.textContent = year;
                        grid.appendChild(divider);
                        currentYear = year;
                    }
                }

                grid.appendChild(card);
            });

            const button = panel.querySelector('[data-bangumi-load]') as HTMLButtonElement;
            if (button) button.hidden = Boolean(query) || initial === 0 || limit >= matchedCount;

            const empty = panel.querySelector('[data-bangumi-empty]') as HTMLElement;
            if (empty) empty.hidden = matchedCount > 0;

            const count = panel.querySelector('[data-bangumi-count]') as HTMLElement;
            if (count) {
                count.textContent = query ? `${matchedCount} / ${cards.length} 部` : `${cards.length} 部`;
            }
        };

        panels.forEach(panel => {
            panel.dataset.bangumiVisibleCount = panel.dataset.bangumiInitial && Number(panel.dataset.bangumiInitial) > 0
                ? panel.dataset.bangumiInitial
                : String(panel.querySelectorAll('[data-bangumi-card]').length);
            if (!panel.dataset.bangumiView) panel.dataset.bangumiView = 'rating';

            const button = panel.querySelector('[data-bangumi-load]') as HTMLButtonElement;
            renderPanel(panel);

            if (button) {
                button.addEventListener('click', () => {
                    const step = Number(panel.dataset.bangumiStep || 8);
                    const current = Number(panel.dataset.bangumiVisibleCount || 0);

                    panel.dataset.bangumiVisibleCount = String(current + step);
                    renderPanel(panel);
                });
            }

            const viewButtons = panel.querySelectorAll('[data-bangumi-view]') as NodeListOf<HTMLButtonElement>;
            viewButtons.forEach(viewButton => {
                viewButton.addEventListener('click', () => {
                    const mode = viewButton.dataset.bangumiView || 'rating';
                    panel.dataset.bangumiView = mode;
                    panel.dataset.bangumiVisibleCount = panel.dataset.bangumiInitial && Number(panel.dataset.bangumiInitial) > 0
                        ? panel.dataset.bangumiInitial
                        : String(panel.querySelectorAll('[data-bangumi-card]').length);
                    viewButtons.forEach(button => {
                        button.setAttribute('aria-pressed', String(button.dataset.bangumiView === mode));
                    });
                    renderPanel(panel);
                });
            });
        });

        if (searchInput) {
            searchInput.addEventListener('input', () => {
                const activePanel = getActivePanel();
                if (!activePanel) return;

                activePanel.dataset.bangumiSearch = searchInput.value;
                renderPanel(activePanel);
            });
        }

        tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                const name = tab.dataset.bangumiTab;
                if (name) activatePanel(name);
            });
        });

        setupRandomRecommendation(root);
        setupBangumiModal(root, signal);

        const activeTab = Array.from(tabs).find(tab => tab.getAttribute('aria-pressed') === 'true') || tabs[0];
        if (activeTab.dataset.bangumiTab) activatePanel(activeTab.dataset.bangumiTab);
    });
}

function sortBangumiCards(cards: HTMLElement[], mode: string) {
    return [...cards].sort((left, right) => {
        if (mode === 'year') {
            const yearDiff = Number(right.dataset.bangumiYear || 0) - Number(left.dataset.bangumiYear || 0);
            if (yearDiff) return yearDiff;
        }

        const rateDiff = Number(right.dataset.bangumiRate || 0) - Number(left.dataset.bangumiRate || 0);
        if (rateDiff) return rateDiff;

        const scoreDiff = Number(right.dataset.bangumiSiteScore || 0) - Number(left.dataset.bangumiSiteScore || 0);
        if (scoreDiff) return scoreDiff;

        return (left.dataset.bangumiTitle || '').localeCompare(right.dataset.bangumiTitle || '', 'zh-Hans');
    });
}

function normalizeBangumiSearch(value: string) {
    return value.trim().toLocaleLowerCase();
}

function matchesBangumiSearch(card: HTMLElement, query: string) {
    if (!query) return true;

    const searchText = [
        card.dataset.bangumiSearchText,
        card.dataset.bangumiTitle,
        card.dataset.bangumiYear
    ].filter(Boolean).join(' ').toLocaleLowerCase();

    return query.split(/\s+/).every(part => searchText.includes(part));
}

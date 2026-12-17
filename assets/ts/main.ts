/*!
*   Hugo Theme Stack
*
*   @author: Jimmy Cai
*   @website: https://jimmycai.com
*   @link: https://github.com/CaiJimmy/hugo-theme-stack
*/
import menu from 'ts/menu';
import createElement from 'ts/createElement';
import StackColorScheme from 'ts/colorScheme';
import StackGallery from 'ts/gallery';
import { setupScrollspy } from 'ts/scrollspy';
import { setupArticle } from 'ts/article';
import { setupPhotoGallery } from 'ts/photo-gallery';
import { setupBangumiCollection } from 'ts/bangumi';
import { setupFriendCircle } from 'ts/friend-circle';
import { searchInit } from 'ts/search';

let colorScheme: StackColorScheme;
let currentPage: { container: Element; controller: AbortController } | undefined;

function destroy() {
    currentPage?.controller.abort();
    currentPage = undefined;
}

function init(scrollPosition?: [number, number]) {
    const container = document.querySelector('.main-container');
    if (!container || currentPage?.container === container) return;

    destroy();
    const controller = new AbortController();
    currentPage = { container, controller };
    const { signal } = controller;

    menu();
    if (!colorScheme) colorScheme = new StackColorScheme();
    const toggle = document.getElementById('dark-mode-toggle');
    if (toggle) colorScheme.bindClick(toggle);

    searchInit(signal, scrollPosition);
    setupFriendCircle();
    setupBangumiCollection(signal);
    setupArticle(signal);

    const content = container.querySelector<HTMLElement>('.article-content');
    if (content) {
        const masonry = content.querySelector<HTMLElement>('#photo-masonry');
        if (masonry) {
            setupPhotoGallery(masonry, signal);
        } else {
            new StackGallery(content, signal);
        }
    }
    setupScrollspy(signal);
}

declare global {
    interface Window {
        createElement: typeof createElement;
        Stack: { init: typeof init; destroy: typeof destroy };
    }
}

window.Stack = { init, destroy };
window.createElement = createElement;

// Deferred scripts can run as soon as the markup is parsed, before images load.
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => init(), { once: true });
} else {
    init();
}

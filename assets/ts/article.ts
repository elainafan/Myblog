const LONG_CODE_LINE_THRESHOLD = 80;

interface RandomPostItem {
    title: string;
    url: string;
}

function setupCodeBlocks() {
    const highlights = document.querySelectorAll('.article-content div.highlight') as NodeListOf<HTMLElement>;
    const copyText = `Copy`,
        copiedText = `Copied!`;

    highlights.forEach(highlight => {
        if (highlight.dataset.enhanced === 'true') return;
        highlight.dataset.enhanced = 'true';

        const codeBlock = highlight.querySelector('code[data-lang]') as HTMLElement;
        if (!codeBlock) return;

        const copyButton = document.createElement('button');
        copyButton.innerHTML = copyText;
        copyButton.classList.add('copyCodeButton');
        highlight.appendChild(copyButton);

        copyButton.addEventListener('click', () => {
            navigator.clipboard.writeText(codeBlock.textContent)
                .then(() => {
                    copyButton.textContent = copiedText;

                    setTimeout(() => {
                        copyButton.textContent = copyText;
                    }, 1000);
                })
                .catch(err => {
                    alert(err)
                    console.log('Something went wrong', err);
                });
        });

        const lineCount = highlight.querySelectorAll('.lnt').length || (codeBlock.textContent || '').split('\n').length;
        if (lineCount <= LONG_CODE_LINE_THRESHOLD) return;

        highlight.classList.add('is-collapsible', 'is-collapsed');

        const expandButton = document.createElement('button');
        expandButton.type = 'button';
        expandButton.className = 'codeFoldButton';
        expandButton.textContent = `展开完整代码（${lineCount} 行）`;
        highlight.appendChild(expandButton);

        expandButton.addEventListener('click', () => {
            const collapsed = highlight.classList.toggle('is-collapsed');
            expandButton.textContent = collapsed ? `展开完整代码（${lineCount} 行）` : '收起代码';
        });
    });
}

function setupReadingProgress(signal: AbortSignal) {
    const content = document.querySelector<HTMLElement>('.article-page .main-article .article-content');
    if (!content) return;

    const bar = document.createElement('div');
    bar.className = 'reading-progress';
    bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);

    function update() {
        const total = Math.max(content.scrollHeight - window.innerHeight * 0.55, 1);
        const progress = Math.min(Math.max(-content.getBoundingClientRect().top / total, 0), 1);
        bar.style.transform = `scaleX(${progress})`;
    }

    window.addEventListener('scroll', update, { passive: true, signal });
    window.addEventListener('resize', update, { signal });
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(update) : null;
    observer?.observe(content);
    signal.addEventListener('abort', () => {
        observer?.disconnect();
        bar.remove();
    }, { once: true });
    update();
}

function setupRandomWalk() {
    const links = document.querySelectorAll('[data-random-post]') as NodeListOf<HTMLAnchorElement>;
    const data = document.getElementById('random-posts-data');
    if (!links.length || !data?.textContent) return;

    let posts: RandomPostItem[];
    try {
        const parsed = JSON.parse(data.textContent);
        posts = typeof parsed === 'string' ? JSON.parse(parsed) : parsed;
    } catch (err) {
        console.log('Failed to parse random post list', err);
        return;
    }

    if (!Array.isArray(posts) || !posts.length) return;

    links.forEach(link => {
        if (link.dataset.randomBound === 'true') return;
        link.dataset.randomBound = 'true';

        link.addEventListener('click', event => {
            event.preventDefault();

            const currentPath = window.location.pathname.replace(/\/$/, '');
            const candidates = posts.filter(post => {
                const postPath = new URL(post.url, window.location.origin).pathname.replace(/\/$/, '');
                return postPath !== currentPath;
            });
            const pool = candidates.length ? candidates : posts;
            const post = pool[Math.floor(Math.random() * pool.length)];

            window.location.assign(post.url);
        });
    });
}

export function setupArticle(signal: AbortSignal) {
    setupCodeBlocks();
    setupRandomWalk();
    setupReadingProgress(signal);
}

interface pageData {
    title: string,
    date: string,
    permalink: string,
    content: string,
    image?: string,
    series?: string
}

interface match {
    start: number,
    end: number
}

/**
 * Escape HTML tags as HTML entities
 * Edited from:
 * @link https://stackoverflow.com/a/5499821
 */
const tagsToReplace = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    '…': '&hellip;'
};

function replaceTag(tag) {
    return tagsToReplace[tag] || tag;
}

function replaceHTMLEnt(str) {
    return str.replace(/[&<>"]/g, replaceTag);
}

function escapeRegExp(string: string) {
    return string.replace(/[.*+\-?^${}()|[\]\\]/g, '\\$&');
}

const PAGE_SIZE = 20;
const indexes = new Map<string, Promise<pageData[]>>();
let previousView: { url: string; count: number } | undefined;

function loadIndex(url: string) {
    const cached = indexes.get(url);
    if (cached) return cached;

    const request = fetch(url).then(response => {
        if (!response.ok) throw new Error(String(response.status));
        return response.json();
    }).then(data => {
        if (!Array.isArray(data)) throw new Error('Invalid search index');
        return data as pageData[];
    }).catch(error => {
        indexes.delete(url);
        throw error;
    });
    indexes.set(url, request);
    return request;
}

function matches(text: string, pattern: RegExp): match[] {
    return Array.from(text.matchAll(pattern), hit => ({
        start: hit.index!,
        end: hit.index! + hit[0].length
    }));
}

class Search {
    private readonly input: HTMLInputElement;
    private readonly list: HTMLElement;
    private readonly resultTitle: HTMLElement;
    private readonly more: HTMLButtonElement;
    private requestId = 0;
    private query = '';
    private pattern: RegExp;
    private results: pageData[] = [];
    private rendered = 0;

    constructor(private readonly form: HTMLFormElement, signal: AbortSignal, scrollPosition?: [number, number]) {
        this.input = form.querySelector('input')!;
        this.list = document.querySelector('.search-result--list')!;
        this.resultTitle = document.querySelector('.search-result--title')!;
        this.more = document.querySelector('[data-search-more]')!;

        let composing = false;
        const submit = () => {
            const value = this.input.value.trim();
            if (value === this.query) return;
            this.updateQuery(value);
        };
        this.input.addEventListener('compositionstart', () => { composing = true; }, { signal });
        this.input.addEventListener('compositionend', () => {
            composing = false;
            submit();
        }, { signal });
        this.input.addEventListener('input', event => {
            if (!composing && !(event as InputEvent).isComposing) submit();
        }, { signal });
        this.form.addEventListener('submit', event => {
            event.preventDefault();
            if (!composing) this.updateQuery(this.input.value.trim());
        }, { signal });
        this.more.addEventListener('click', () => this.appendResults(PAGE_SIZE), { signal });
        window.addEventListener('popstate', () => this.restoreQuery(), { signal });
        signal.addEventListener('abort', () => { ++this.requestId; }, { once: true });
        this.restoreQuery(scrollPosition);
    }

    private restoreQuery(scrollPosition?: [number, number]) {
        const url = new URL(location.href);
        if (url.pathname !== new URL(this.form.action).pathname) return;
        const query = (url.searchParams.get('keyword') || '').trim();
        this.input.value = query;
        const count = previousView?.url === url.href ? previousView.count : PAGE_SIZE;
        this.search(query, count, scrollPosition);
    }

    private updateQuery(query: string) {
        const url = new URL(location.href);
        if (query) url.searchParams.set('keyword', query);
        else url.searchParams.delete('keyword');

        history.replaceState({ ...history.state, url: url.href }, '', url.href);
        this.search(query, PAGE_SIZE);
    }

    private async search(query: string, count: number, scrollPosition?: [number, number]) {
        const requestId = ++this.requestId;
        this.query = query;
        this.results = [];
        this.rendered = 0;
        this.more.hidden = true;
        this.list.replaceChildren();
        this.list.setAttribute('aria-busy', String(Boolean(query)));
        if (!query) {
            this.resultTitle.textContent = '';
            previousView = undefined;
            return;
        }

        this.resultTitle.textContent = '正在搜索…';
        const start = performance.now();
        let data: pageData[];
        try {
            data = await loadIndex(this.form.dataset.json!);
        } catch {
            if (requestId === this.requestId) {
                this.list.setAttribute('aria-busy', 'false');
                this.resultTitle.textContent = '搜索索引加载失败，请重试。';
            }
            return;
        }
        if (requestId !== this.requestId || !this.form.isConnected) return;

        this.pattern = new RegExp(query.split(/\s+/).map(escapeRegExp).join('|'), 'gi');
        const pattern = this.pattern;
        this.results = data.map(item => ({
            item,
            hits: (item.title.match(pattern)?.length || 0) + (item.content.match(pattern)?.length || 0)
        })).filter(entry => entry.hits > 0)
            .sort((a, b) => b.hits - a.hits)
            .map(entry => entry.item);

        this.appendResults(count);
        this.resultTitle.textContent = this.form.dataset.resultTitle!
            .replace('#PAGES_COUNT', String(this.results.length))
            .replace('#TIME_SECONDS', ((performance.now() - start) / 1000).toPrecision(1));
        this.list.setAttribute('aria-busy', 'false');
        // PJAX attempts to scroll while the asynchronous results are still empty.
        if (scrollPosition) {
            window.scrollTo({ left: scrollPosition[0], top: scrollPosition[1], behavior: 'instant' });
        }
    }

    private appendResults(count: number) {
        const fragment = document.createDocumentFragment();
        for (const item of this.results.slice(this.rendered, this.rendered + count)) {
            const titleHits = matches(item.title, this.pattern);
            const contentHits = matches(item.content, this.pattern);
            const title = titleHits.length
                ? Search.processMatches(item.title, titleHits, false)
                : replaceHTMLEnt(item.title);
            const preview = contentHits.length
                ? Search.processMatches(item.content, contentHits)
                : replaceHTMLEnt(item.content.slice(0, 140));
            fragment.append(Search.render({ ...item, title, preview }));
            this.rendered++;
        }
        this.list.append(fragment);
        this.more.hidden = this.rendered >= this.results.length;
        this.more.textContent = `加载更多（${this.rendered} / ${this.results.length}）`;
        previousView = { url: location.href, count: Math.max(PAGE_SIZE, this.rendered) };
        window.pjax?.refresh(this.list);
    }

    /**
     * Processes search matches
     * @param str original text
     * @param matches array of matches
     * @param ellipsis whether to add ellipsis to the end of each match
     * @param charLimit max length of preview string
     * @param offset how many characters before and after the match to include in preview
     * @returns preview string
     */
    private static processMatches(str: string, matches: match[], ellipsis: boolean = true, charLimit = 140, offset = 20): string {
        matches.sort((a, b) => {
            return a.start - b.start;
        });

        let i = 0,
            lastIndex = 0,
            charCount = 0;

        const resultArray: string[] = [];

        while (i < matches.length) {
            const item = matches[i];

            /// item.start >= lastIndex (equal only for the first iteration)
            /// because of the while loop that comes after, iterating over variable j

            if (ellipsis && item.start - offset > lastIndex) {
                resultArray.push(`${replaceHTMLEnt(str.substring(lastIndex, lastIndex + offset))} [...] `);
                resultArray.push(`${replaceHTMLEnt(str.substring(item.start - offset, item.start))}`);
                charCount += offset * 2;
            }
            else {
                /// If the match is too close to the end of last match, don't add ellipsis
                resultArray.push(replaceHTMLEnt(str.substring(lastIndex, item.start)));
                charCount += item.start - lastIndex;
            }

            let j = i + 1,
                end = item.end;

            /// Include as many matches as possible
            /// [item.start, end] is the range of the match
            while (j < matches.length && matches[j].start <= end) {
                end = Math.max(matches[j].end, end);
                ++j;
            }

            resultArray.push(`<mark>${replaceHTMLEnt(str.substring(item.start, end))}</mark>`);
            charCount += end - item.start;

            i = j;
            lastIndex = end;

            if (ellipsis && charCount > charLimit) break;
        }

        /// Add the rest of the string
        if (lastIndex < str.length) {
            let end = str.length;
            if (ellipsis) end = Math.min(end, lastIndex + offset);

            resultArray.push(`${replaceHTMLEnt(str.substring(lastIndex, end))}`);

            if (ellipsis && end != str.length) {
                resultArray.push(` [...]`);
            }
        }

        return resultArray.join('');
    }

    private static render(item: pageData & { preview: string }) {
        return <article>
            <a href={item.permalink}>
                <div class="article-details">
                    <h2 class="article-title" dangerouslySetInnerHTML={{ __html: item.title }}></h2>
                    {item.series && <p class="article-subtitle">{item.series}</p>}
                    <section class="article-preview" dangerouslySetInnerHTML={{ __html: item.preview }}></section>
                </div>
                {item.image &&
                    <div class="article-image">
                        <img src={item.image} loading="lazy" />
                    </div>
                }
            </a>
        </article>;
    }
}

declare global {
    interface Window {
        pjax?: { refresh: (root: Element) => void };
    }
}

export function searchInit(signal: AbortSignal, scrollPosition?: [number, number]) {
    const form = document.querySelector<HTMLFormElement>('form[data-result-title][data-json]');
    if (form) new Search(form, signal, scrollPosition);
}

export default Search;

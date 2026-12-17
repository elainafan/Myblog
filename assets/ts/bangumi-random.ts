interface BangumiSearchSubject {
    id?: number;
    name: string;
    name_cn?: string;
    date?: string;
    rank?: number;
    rating?: {
        score?: number;
    };
    images?: {
        grid?: string;
        common?: string;
        medium?: string;
        large?: string;
    };
    fallbackUrl?: string;
}

interface BangumiSearchResponse {
    data?: BangumiSearchSubject[];
}

const BANGUMI_RANDOM_MIN_YEAR = 2006;
const BANGUMI_RANDOM_TIMEOUT = 1600;
const BANGUMI_NON_JP_KEYWORDS = /spider|batman|superman|marvel|dc|pixar|disney|dreamworks|lego|star wars|rick and morty|sponge|simpsons|south park|adventure time|蜘蛛侠|蝙蝠侠|超人|复仇者|星球大战|辛普森/i;
const BANGUMI_SIDE_STORY_KEYWORDS = /ova|oad|ona|movie|special|specials|特典|映像特典|剧场版|劇場版|映画|总集篇|總集篇|番外|外传|外傳|小剧场|小劇場|sp\b/i;
const BANGUMI_FALLBACK_SUBJECTS: BangumiSearchSubject[] = [
    { id: 10380, name: 'STEINS;GATE', name_cn: '命运石之门', date: '2011', rating: { score: 8.8 }, rank: 8, images: { common: 'https://lain.bgm.tv/r/400/pic/cover/l/a9/79/10380_YwP4R.jpg' } },
    { id: 9717, name: '魔法少女まどか☆マギカ', name_cn: '魔法少女小圆', date: '2011', rating: { score: 8.6 }, rank: 34, images: { common: 'https://lain.bgm.tv/r/400/pic/cover/l/cb/57/9717_sAVag.jpg' } },
    { id: 1424, name: 'けいおん！', name_cn: '轻音少女', date: '2009', rating: { score: 8.3 }, rank: 104, images: { common: 'https://lain.bgm.tv/r/400/pic/cover/l/48/9d/1424_q8FMQ.jpg' } },
    { id: 207195, name: 'ゆるキャン△', name_cn: '摇曳露营△', date: '2018', rating: { score: 8.2 }, rank: 117, images: { common: 'https://lain.bgm.tv/r/400/pic/cover/l/18/bc/207195_2Cp3o.jpg' } },
    { id: 328609, name: 'ぼっち・ざ・ろっく！', name_cn: '孤独摇滚！', date: '2022', rating: { score: 8.4 }, rank: 72, images: { common: 'https://lain.bgm.tv/r/400/pic/cover/l/e2/e7/328609_2EHLJ.jpg' } },
    { id: 27364, name: '氷菓', name_cn: '冰菓', date: '2012', rating: { score: 8.2 }, rank: 150, images: { common: 'https://lain.bgm.tv/r/400/pic/cover/l/cd/38/27364_1ZFmr.jpg' } },
    { id: 2585, name: 'とある科学の超電磁砲', name_cn: '某科学的超电磁炮', date: '2009', rating: { score: 7.5 }, rank: 838, images: { common: 'https://lain.bgm.tv/r/400/pic/cover/l/36/e7/2585_pn2eP.jpg' } },
    { id: 54433, name: 'やはり俺の青春ラブコメはまちがっている。', name_cn: '我的青春恋爱物语果然有问题', date: '2013', rating: { score: 7.5 }, rank: 828, images: { common: 'https://lain.bgm.tv/r/400/pic/cover/l/1e/f1/54433_JZ99l.jpg' } },
    { id: 41488, name: 'さくら荘のペットな彼女', name_cn: '樱花庄的宠物女孩', date: '2012', rating: { score: 7.4 }, rank: 1091, images: { common: 'https://lain.bgm.tv/r/400/pic/cover/l/01/a2/41488_qw09G.jpg' } },
    { id: 243981, name: 'やがて君になる', name_cn: '终将成为你', date: '2018', rating: { score: 7.8 }, rank: 392, images: { common: 'https://lain.bgm.tv/r/400/pic/cover/l/bc/72/243981_J20I2.jpg' } },
    { id: 378862, name: 'お兄ちゃんはおしまい！', name_cn: '别当欧尼酱了！', date: '2023', rating: { score: 7.6 }, rank: 716, images: { common: 'https://lain.bgm.tv/r/400/pic/cover/l/7e/ca/378862_24TnR.jpg' } },
    { id: 531159, name: '日々は過ぎれど飯うまし', name_cn: '时光流逝，饭菜依旧美味', date: '2025', rating: { score: 7.7 }, rank: 574, images: { common: 'https://lain.bgm.tv/r/400/pic/cover/l/d3/5d/531159_BayD9.jpg' } }
];

let bangumiRandomPool: BangumiSearchSubject[] = [];
let bangumiRandomRequest: Promise<BangumiSearchSubject[]> | null = null;

async function pickBangumiSubject(button: HTMLButtonElement, result: HTMLAnchorElement, cover: HTMLElement, label: HTMLElement, title: HTMLElement, meta: HTMLElement) {
    button.disabled = true;
    button.textContent = bangumiRandomPool.length ? '抽取中...' : '连接 Bangumi...';

    try {
        if (!bangumiRandomPool.length) {
            bangumiRandomPool = await withTimeout(bangumiRandomRequest || fetchBangumiRandomCandidates(), BANGUMI_RANDOM_TIMEOUT);
        }
        if (!bangumiRandomPool.length) throw new Error('No Bangumi candidates');

        const index = Math.floor(Math.random() * bangumiRandomPool.length);
        const subject = bangumiRandomPool.splice(index, 1)[0];
        renderRandomBangumiSubject(subject, result, cover, label, title, meta, false);
        button.textContent = '再抽一部';
        if (bangumiRandomPool.length < 5) queueBangumiRandomPrefetch();
    } catch (err) {
        console.log('Failed to pick Bangumi subject', err);
        const subject = BANGUMI_FALLBACK_SUBJECTS[Math.floor(Math.random() * BANGUMI_FALLBACK_SUBJECTS.length)];
        renderRandomBangumiSubject(subject, result, cover, label, title, meta, true);
        button.textContent = '再抽一部';
    } finally {
        button.disabled = false;
    }
}

function queueBangumiRandomPrefetch() {
    if (bangumiRandomRequest || bangumiRandomPool.length >= 8) return;

    bangumiRandomRequest = fetchBangumiRandomCandidates()
        .then(candidates => {
            bangumiRandomPool = [...bangumiRandomPool, ...candidates].slice(-24);
            return candidates;
        })
        .catch(err => {
            console.log('Failed to prefetch Bangumi subjects', err);
            return [];
        })
        .finally(() => {
            bangumiRandomRequest = null;
        }) as Promise<BangumiSearchSubject[]>;
}

async function fetchBangumiRandomCandidates() {
    const offset = Math.floor(Math.random() * 1800);
    const response = await fetch(`https://api.bgm.tv/v0/subjects?type=2&sort=rank&limit=20&offset=${offset}`, {
        headers: {
            'Accept': 'application/json'
        }
    });

    if (!response.ok) throw new Error(`Bangumi request failed: ${response.status}`);

    const payload = await response.json() as BangumiSearchResponse;
    return (payload.data || []).filter(isBangumiRandomCandidate);
}

function withTimeout<T>(promise: Promise<T>, timeout: number) {
    return new Promise<T>((resolve, reject) => {
        const timer = window.setTimeout(() => reject(new Error('Bangumi request timeout')), timeout);

        promise
            .then(value => resolve(value))
            .catch(err => reject(err))
            .finally(() => window.clearTimeout(timer));
    });
}

function renderRandomBangumiSubject(subject: BangumiSearchSubject, result: HTMLAnchorElement, cover: HTMLElement, label: HTMLElement, title: HTMLElement, meta: HTMLElement, fallback: boolean) {
    const subjectTitle = subject.name_cn || subject.name || 'Untitled';
    const image = subject.images?.common || subject.images?.medium || subject.images?.large || subject.images?.grid;
    const year = subject.date ? subject.date.slice(0, 4) : '';
    const score = subject.rating?.score || 0;
    const metaItems = [
        year,
        score ? `Bangumi ${score}` : '',
        subject.rank ? `#${subject.rank}` : '',
        fallback ? '本地兜底' : ''
    ].filter(Boolean);

    result.href = subject.id
        ? `https://bangumi.tv/subject/${subject.id}`
        : `https://bangumi.tv/subject_search/${encodeURIComponent(subjectTitle)}?cat=2`;
    label.textContent = fallback ? 'Bangumi 随机推荐 · 兜底池' : 'Bangumi 随机推荐';
    title.textContent = subjectTitle;
    meta.textContent = metaItems.join(' · ');
    cover.innerHTML = image ? `<img src="${image}" alt="${escapeHTML(subjectTitle)}" loading="lazy" referrerpolicy="no-referrer">` : '';
    result.classList.add('is-visible');
}

function isBangumiRandomCandidate(subject: BangumiSearchSubject) {
    const year = getBangumiYear(subject);
    const title = `${subject.name || ''} ${subject.name_cn || ''}`;
    const hasJapaneseKana = /[\u3040-\u30ff]/.test(subject.name || '');

    return Boolean(subject.id)
        && year >= BANGUMI_RANDOM_MIN_YEAR
        && (subject.rating?.score || 0) >= 6
        && hasJapaneseKana
        && !BANGUMI_NON_JP_KEYWORDS.test(title)
        && !BANGUMI_SIDE_STORY_KEYWORDS.test(title);
}

function getBangumiYear(subject: BangumiSearchSubject) {
    const match = /^(\d{4})/.exec(subject.date || '');
    return match ? Number(match[1]) : 0;
}

function escapeHTML(value: string) {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

export function setupRandomRecommendation(root: HTMLElement) {
    const randomButton = root.querySelector('[data-bangumi-random]') as HTMLButtonElement;
    const randomResult = root.querySelector('[data-bangumi-random-result]') as HTMLAnchorElement;
    const randomCover = root.querySelector('[data-bangumi-random-cover]') as HTMLElement;
    const randomLabel = root.querySelector('[data-bangumi-random-label]') as HTMLElement;
    const randomTitle = root.querySelector('[data-bangumi-random-title]') as HTMLElement;
    const randomMeta = root.querySelector('[data-bangumi-random-meta]') as HTMLElement;
    if (!randomButton || !randomResult || !randomCover || !randomLabel || !randomTitle || !randomMeta) return;

    queueBangumiRandomPrefetch();
    randomButton.addEventListener('click', () => {
        pickBangumiSubject(randomButton, randomResult, randomCover, randomLabel, randomTitle, randomMeta);
    });
}

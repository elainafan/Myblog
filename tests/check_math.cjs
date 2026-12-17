// Run against a Hugo build with the KaTeX release pinned by the theme.
const fs = require('node:fs');
const path = require('node:path');
const renderMath = require('katex/contrib/auto-render');
const { parseHTML, Node } = require('linkedom');

global.Node = Node;

const output = path.resolve(process.argv[2] || 'public');
const delimiters = [
    { left: '$$', right: '$$', display: true },
    { left: '$', right: '$', display: false },
    { left: '\\(', right: '\\)', display: false },
    { left: '\\[', right: '\\]', display: true }
];

let articles = 0;
let errors = 0;
let formulas = 0;
for (const file of fs.readdirSync(output, { recursive: true })) {
    if (!file.endsWith('.html')) continue;
    const page = fs.readFileSync(path.join(output, file), 'utf8');
    const { document } = parseHTML(page);
    const article = document.querySelector('.main-article .math-katex')?.closest('.main-article');
    if (!article || article.querySelector('#encrypt-box')) continue;

    articles++;
    global.document = document;
    renderMath(article, {
        delimiters,
        strict: 'ignore',
        ignoredClasses: ['gist', 'katex'],
        errorCallback(message, error) {
            console.error(file, message, error.message);
            errors++;
        }
    });
    formulas += article.querySelectorAll('.katex').length;
}

console.log(articles, 'pages checked,', formulas, 'formulas rendered,', errors, 'parse errors');
if (!articles || !formulas || errors) process.exitCode = 1;

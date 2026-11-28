import MarkdownIt from './vendor/markdown-it-15.0.3/markdown-it.mjs';

const markdown = new MarkdownIt({html: false, breaks: true}).disable('image');

export function renderAnswer(source) {
  const article = document.createElement('section');
  article.className = 'copy response';
  article.setAttribute('aria-label', 'AI の回答');
  article.tabIndex = 0;
  article.innerHTML = markdown.render(source);

  for (const link of article.querySelectorAll('a')) {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
  for (const table of article.querySelectorAll('table')) {
    const scroll = document.createElement('div');
    scroll.className = 'table-scroll';
    table.replaceWith(scroll);
    scroll.append(table);
  }
  for (const pre of article.querySelectorAll('pre')) {
    const code = pre.querySelector('code');
    if (!code) continue;
    const block = document.createElement('div');
    block.className = 'code-block';
    const bar = document.createElement('div');
    bar.className = 'code-bar';
    const language = document.createElement('span');
    language.textContent = code.className.replace(/^language-/, '');
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.title = 'コードをコピー';
    copy.setAttribute('aria-label', copy.title);
    copy.textContent = '⧉';
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(code.textContent);
        copy.textContent = '✓';
      } catch {
        const range = document.createRange();
        range.selectNodeContents(code);
        window.getSelection().removeAllRanges();
        window.getSelection().addRange(range);
      }
    };
    bar.append(language, copy);
    pre.replaceWith(block);
    block.append(bar, pre);
  }
  return article;
}

(() => {
  'use strict';

  // 每个独立 HTML 的 data-page 对应一个内容文件。
  const files = {
    home: ['home.md'],
    publications: ['publications-publications.md', 'publications-preprints.md'],
    talks: ['talks.md'],
    teaching: ['teaching.md'],
    travel: ['travel.md'],
    others: ['others.md']
  };
  const page = document.body.dataset.page || 'home';
  const main = document.getElementById('main');
  const storageKey = 'heng-zhang-language';
  let config, language = 'zh', documents = [];
  let filter = 'all', query = '';

  const text = value => typeof value === 'string'
    ? value : (value?.[language] ?? value?.zh ?? value?.en ?? '');
  const ui = (zh, en) => language === 'zh' ? zh : en;
  const escape = value => String(value ?? '').replace(/[&<>"']/g,
    character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));

  function pageUrl(file) {
    const url = new URL(file, window.location.href);
    url.searchParams.set('lang', language);
    return url.href;
  }

  async function readFile(path) {
    const response = await fetch(path, {cache:'no-cache'});
    if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
    return response.text();
  }

  // Markdown 中两个语言标记之间的内容分别用于中文和英文。
  function selectLanguage(source) {
    const markers = [...source.matchAll(/<!--\s*lang:(zh|en)\s*-->/g)];
    if (!markers.length) return source;
    let index = markers.findIndex(item => item[1] === language);
    if (index < 0) index = 0;
    const start = markers[index].index + markers[index][0].length;
    const end = markers[index + 1]?.index ?? source.length;
    return source.slice(start, end).trim();
  }

  function markdownFragment(source) {
    const template = document.createElement('template');
    template.innerHTML = window.marked.parse(selectLanguage(source));
    // 允许常见 Markdown 排版，移除可执行 HTML。
    template.content.querySelectorAll(
      'script,style,iframe,object,embed,form,input,button,textarea,select,link,meta,base,svg,math'
    ).forEach(element => element.remove());
    template.content.querySelectorAll('*').forEach(element => {
      [...element.attributes].forEach(attribute => {
        const key = attribute.name.toLowerCase();
        if (key.startsWith('on') || key === 'srcdoc' || key === 'style') {
          element.removeAttribute(attribute.name);
        }
        if (['href','src','xlink:href','action','formaction'].includes(key)) {
          try {
            const protocol = new URL(attribute.value, window.location.href).protocol;
            if (!['http:','https:','mailto:','tel:'].includes(protocol)) {
              element.removeAttribute(attribute.name);
            }
          } catch (_) { element.removeAttribute(attribute.name); }
        }
      });
      if (element.tagName === 'A' && /^https?:/i.test(element.getAttribute('href') || '')) {
        element.target = '_blank';
        element.rel = 'noopener noreferrer';
      }
    });
    // 不依赖 marked 自动生成的标题 id，避免两种文献出现重复 id。
    template.content.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));
    return template.content;
  }

  function renderHeader() {
    const links = config.navigation.map(item => `
      <a href="${escape(pageUrl(item.file))}"${item.key === page ? ' aria-current="page"' : ''}>${escape(text(item))}</a>
    `).join('');
    document.getElementById('siteHeader').innerHTML = `
      <div class="wrap header-row">
        <a class="brand" href="${escape(pageUrl('index.html'))}">
          <span class="flower" aria-hidden="true">✿</span>${escape(text(config.name))}
        </a>
        <nav class="nav" aria-label="${ui('主导航','Main navigation')}">${links}</nav>
        <div class="language" role="group" aria-label="${ui('语言','Language')}">
          <button type="button" data-language="zh" lang="zh-CN" aria-pressed="${language === 'zh'}">中文</button>
          <button type="button" data-language="en" lang="en" aria-pressed="${language === 'en'}">EN</button>
        </div>
      </div>`;
  }

  function renderFooter() {
    const emails = (config.emails || []).map(email =>
      `<a href="mailto:${escape(email)}">${escape(email)}</a>`).join('');
    const github = config.github
      ? `<a href="${escape(config.github)}" target="_blank" rel="noopener noreferrer">GitHub</a>` : '';
    document.getElementById('siteFooter').innerHTML = `
      <div class="wrap footer-row">
        <div><p class="footer-name">© ${new Date().getFullYear()} ${escape(text(config.name))}</p>
        <p class="footer-motto">✿ ${escape(text(config.motto))}</p></div>
        <div class="footer-links">${emails}${github}</div>
      </div>`;
  }

  function renderHome() {
    const topics = config.topics?.[language] || config.topics?.zh || [];
    const email = config.emails?.[0] || '';
    main.innerHTML = `
      <section class="hero"><div class="wrap hero-grid">
        <div>
          <span class="tag">✧ ${escape(topics.join(' · '))}</span>
          <p class="greeting">${ui('你好呀，我是','Hi there, I’m')}</p>
          <h1><span class="name-line">${escape(text(config.name))}</span></h1>
          <p class="role">${escape(text(config.school))}<br>${escape(text(config.institution))}<br>${escape(text(config.role))}</p>
          <div class="buttons">
            <a class="button primary" href="${escape(pageUrl('publications.html'))}">${ui('看看我的研究','Explore my research')}</a>
            ${email ? `<a class="button" href="mailto:${escape(email)}">${ui('打个招呼','Say hello')}</a>` : ''}
          </div>
          <p class="motto">✦ ${escape(text(config.motto))}</p>
        </div>
        <figure class="portrait"><img src="${escape(config.avatar)}" width="1280" height="1280"
          alt="${escape(text(config.name))}${ui('的头像','’s avatar')}" fetchpriority="high"></figure>
      </div></section>
      <section class="wrap content-area home-content"><article class="markdown" id="markdownContent"></article></section>`;
    document.getElementById('markdownContent').append(markdownFragment(documents[0]));
  }

  function paperCards(source, kind) {
    const fragment = markdownFragment(source);
    const cards = [];
    let card = null;
    [...fragment.childNodes].forEach(node => {
      if (node.nodeName === 'H3') {
        card = document.createElement('article');
        card.className = 'paper';
        card.dataset.kind = kind;
        cards.push(card);
      }
      if (card) card.append(node);
    });
    cards.forEach(article => {
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = kind === 'preprint'
        ? ui('预印本选录','Selected preprint')
        : (/已录用|\baccepted\b/i.test(article.textContent)
          ? ui('已录用','Accepted') : ui('期刊论文','Journal article'));
      article.prepend(badge);
    });
    return cards;
  }

  function renderPublications(container) {
    const journal = paperCards(documents[0], 'journal');
    const preprints = paperCards(documents[1], 'preprint');
    container.innerHTML = `
      <div class="paper-tools" id="paperTools">
        <div class="filters" role="group" aria-label="${ui('论文分类','Paper categories')}">
          <button type="button" class="filter" data-filter="all">${ui('全部','All')} · ${journal.length + preprints.length}</button>
          <button type="button" class="filter" data-filter="journal">${ui('期刊论文','Journals')} · ${journal.length}</button>
          <button type="button" class="filter" data-filter="preprint">${ui('预印本选录','Selected preprints')} · ${preprints.length}</button>
        </div>
        <input class="search" id="paperSearch" type="search" autocomplete="off"
          aria-label="${ui('搜索论文','Search papers')}" placeholder="${ui('搜索标题、作者、期刊…','Search title, author, journal…')}">
      </div>
      <p class="paper-count" id="paperCount" role="status" aria-live="polite"></p>
      <div class="paper-list" id="paperList"></div>
      <p class="empty" id="noResults" hidden>${ui('没有匹配的论文。','No matching papers.')}</p>
      <p class="paper-note">${ui('期刊年份按书目信息列示；预印本为选录。','Journal years follow bibliographic references. Preprints are selected.')}</p>`;
    document.getElementById('paperList').append(...journal, ...preprints);
    const search = document.getElementById('paperSearch');
    search.value = query;
    search.addEventListener('input', () => { query = search.value; filterPapers(); });
    filterPapers();
  }

  function filterPapers() {
    const papers = [...document.querySelectorAll('.paper')];
    const keyword = query.trim().toLocaleLowerCase();
    let count = 0;
    papers.forEach(paper => {
      const visible = (filter === 'all' || paper.dataset.kind === filter)
        && paper.textContent.toLocaleLowerCase().includes(keyword);
      paper.hidden = !visible;
      if (visible) count++;
    });
    document.querySelectorAll('#paperTools [data-filter]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
    });
    document.getElementById('paperCount').textContent = ui(
      `显示 ${count} / ${papers.length} 篇论文`, `Showing ${count} of ${papers.length} papers`);
    document.getElementById('noResults').hidden = count !== 0;
  }

  function render() {
    const item = config.navigation.find(item => item.key === page);
    const name = text(config.name);
    document.documentElement.lang = language === 'zh' ? 'zh-CN' : 'en';
    document.title = page === 'home' ? text(config.site_title) : `${text(item)} · ${name}`;
    document.querySelector('meta[name="description"]').content = text(config.description);
    document.getElementById('favicon').href = config.favicon;
    document.querySelector('.skip').textContent = ui('跳到正文','Skip to content');
    renderHeader();
    renderFooter();
    if (page === 'home') {
      renderHome();
    } else {
      const eyebrows = {publications:'PAPERS & PREPRINTS',talks:'TALKS',teaching:'TEACHING',travel:'ACADEMIC LIFE',others:'OTHER'};
      main.innerHTML = `<div class="wrap">
        <section class="page-heading"><p class="eyebrow">${escape(eyebrows[page] || '')}</p>
        <h1>${escape(text(item))} <span class="flower" aria-hidden="true">✿</span></h1></section>
        <section class="content-area" id="pageContent"></section></div>`;
      const container = document.getElementById('pageContent');
      if (page === 'publications') renderPublications(container);
      else {
        const article = document.createElement('article');
        article.className = 'markdown';
        article.append(markdownFragment(documents[0]));
        container.append(article);
      }
    }
    main.setAttribute('aria-busy','false');
  }

  document.addEventListener('click', event => {
    const languageButton = event.target.closest('[data-language]');
    if (languageButton && config) {
      language = languageButton.dataset.language === 'en' ? 'en' : 'zh';
      try { localStorage.setItem(storageKey, language); } catch (_) {}
      const url = new URL(window.location.href);
      url.searchParams.set('lang', language);
      try { history.replaceState(null, '', url.href); } catch (_) {}
      render();
    }
    const filterButton = event.target.closest('#paperTools [data-filter]');
    if (filterButton) { filter = filterButton.dataset.filter; filterPapers(); }
  });

  async function start() {
    try {
      if (!window.jsyaml || !window.marked?.parse) {
        throw new Error('Missing static/js/js-yaml.min.js or static/js/marked.min.js');
      }
      config = window.jsyaml.load(await readFile('contents/config.yml'));
      if (!config || !Array.isArray(config.navigation) || !files[page]
          || !config.navigation.some(item => item.key === page)) {
        throw new Error('config.yml: please check navigation and page keys.');
      }
      let saved = config.default_language || 'zh';
      try { saved = localStorage.getItem(storageKey) || saved; } catch (_) {}
      const requested = new URLSearchParams(window.location.search).get('lang');
      language = ['zh','en'].includes(requested) ? requested : (saved === 'en' ? 'en' : 'zh');
      documents = await Promise.all(files[page].map(file => readFile(`contents/${file}`)));
      render();
    } catch (error) {
      main.setAttribute('aria-busy','false');
      main.innerHTML = '<section class="wrap load-error"><h1>页面内容暂时无法加载 / Unable to load this page</h1><p id="loadError" role="alert"></p><p>请检查文件是否已提交，并通过 GitHub Pages 网站访问。<br>Please check the files and open the GitHub Pages URL.</p></section>';
      document.getElementById('loadError').textContent = error.message;
    }
  }
  start();
})();

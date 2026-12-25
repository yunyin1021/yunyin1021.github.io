/* Static bookmark library. Public notes are edited in data/bookmarks.json. */
(() => {
  'use strict';
  let data = [], lang = document.documentElement.lang.startsWith('en') ? 'en' : 'zh';
  let query = '', type = '';
  let cardSizeObserver, activeDialog;
  const tags = new Set();
  const types = {person:['人物','People'], notes:['讲义','Notes'], video:['视频','Video'], knowledge:['知识库','Knowledge'], tool:['工具','Tools'], platform:['平台','Platforms']};
  const subjects = {'拓扑学':'Topology','同伦论':'Homotopy theory','代数学':'Algebra','代数几何':'Algebraic geometry','几何学':'Geometry','分析学':'Analysis','表示论':'Representation theory','李群与李代数':'Lie groups & algebras','线性代数':'Linear algebra','LaTeX':'LaTeX'};
  const tr = (zh, en) => lang === 'zh' ? zh : en;
  // Text fields accept either a string or {"zh": "...", "en": "..."}.
  const local = value => typeof value === 'string' ? value : value?.[lang] || value?.zh || value?.en || '';
  // Keep only the person's name in the data; apply the shared heading here.
  const entryTitle = entry => local(entry.name) + (entry.kind === 'person' ? tr(' 学术主页', ' Academic Homepage') : '');
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const safeURL = value => {if (typeof value !== 'string' || !value.trim()) return ''; try {return ['https:', 'http:'].includes(new URL(value, location.href).protocol) ? value : '';} catch {return '';}};
  const assetURL = value => {try {return ['https:', 'http:'].includes(new URL(value, location.href).protocol) ? value : '';} catch {return '';}};
  // Only inline code and emphasis are supported; HTML is always escaped first.
  const inline = value => esc(value).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  const entryHeading = entry => entry.kind === 'person'
    ? `<span class="bm-scholar-name">${esc(local(entry.name))}</span> <span class="bm-scholar-suffix">${tr('学术主页', 'Academic Homepage')}</span>`
    : esc(local(entry.name));
  const typeName = value => types[value]?.[lang === 'zh' ? 0 : 1] || value;
  const subjectName = value => lang === 'zh' ? value : subjects[value] || value;

  function eligible(entry, resource) {
    const haystack = JSON.stringify([entry.name, entryTitle(entry), entry.fullName, entry.school, entry.description, entry.note, resource.title, resource.url, resource.description, resource.note, resource.courses, resource.subjects, resource.subjects.map(s => subjects[s]), resource.types.map(t => types[t])]).toLocaleLowerCase();
    return (!type || resource.types.includes(type)) && [...tags].every(t => resource.subjects.includes(t)) && query.toLocaleLowerCase().trim().split(/\s+/).every(word => haystack.includes(word));
  }

  function mount() {
    const detail = document.querySelector('main .detail');
    if (!detail) return;
    detail.querySelector('.empty')?.remove();
    detail.querySelectorAll(':scope > .content-row').forEach(row => row.remove());
    let root = document.querySelector('#bookmark-library');
    if (!root) {
      root = document.createElement('section');
      root.id = 'bookmark-library';
      root.className = 'bm';
      detail.insertBefore(root, detail.querySelector('.detail-nav'));
    }
    root.innerHTML = `<nav class="bm-categories" id="bm-types" aria-label="${tr('资源类型','Resource types')}"></nav>
      <div class="bm-subject-row" role="group" aria-label="${tr('学科标签，可多选','Subject tags, select multiple')}"><span class="bm-filter-label">${tr('学科','SUBJECTS')}</span><div class="bm-choices" id="bm-tags"></div></div>
      <div class="bm-search-row"><input id="bm-search" type="search" aria-label="${tr('全文搜索','Full-text search')}" placeholder="${tr('搜索人物、网站、讲义或备注…','Search people, websites, notes…')}" value="${esc(query)}"><button id="bm-reset" type="button">${tr('清除筛选','Clear filters')}</button></div>
      <div class="bm-results-head"><span id="bm-count" role="status"></span></div><div id="bm-results" class="bm-grid"></div>`;
    root.querySelector('#bm-search').addEventListener('input', event => {query = event.target.value; results();});
    root.querySelector('#bm-reset').onclick = () => {query = ''; type = ''; tags.clear(); mount();};
    filters();
    results();
    cardSizeObserver?.disconnect();
    let gridWidth = -1;
    cardSizeObserver = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width !== gridWidth) {
        gridWidth = entry.contentRect.width;
        syncCardHeights();
      }
    });
    cardSizeObserver.observe(root.querySelector('#bm-results'));
  }

  // Measure the natural contents, so long names and language changes stay visible.
  function syncCardHeights() {
    const grid = document.querySelector('#bm-results');
    if (!grid) return;
    let heading = 0, footer = 0;
    grid.querySelectorAll('.bm-card-titles, .bm-logo').forEach(element => {
      heading = Math.max(heading, element.getBoundingClientRect().height);
    });
    grid.querySelectorAll('.bm-card-bottom > *').forEach(element => {
      footer = Math.max(footer, element.getBoundingClientRect().height);
    });
    grid.style.setProperty('--bm-heading-height', `${Math.ceil(heading)}px`);
    grid.style.setProperty('--bm-footer-height', `${Math.ceil(footer) + 17}px`);
  }

  function filters() {
    document.querySelector('#bm-types').innerHTML = [['', tr('全部收藏', 'All bookmarks')], ...Object.entries(types).filter(([key]) => data.some(entry => entry.resources.some(resource => resource.types.includes(key)))).map(([key]) => [key, typeName(key)])].map(([value, label]) => `<button type="button" data-type="${esc(value)}" aria-pressed="${type === value}">${esc(label)}</button>`).join('');
    document.querySelectorAll('[data-type]').forEach(button => button.onclick = () => {type = button.dataset.type; filters(); results();});
    const availableTags = [...new Set(data.flatMap(entry => entry.resources.flatMap(resource => resource.subjects)))].sort();
    document.querySelector('.bm-subject-row').hidden = availableTags.length === 0;
    document.querySelector('#bm-tags').innerHTML = availableTags.map(tag => `<button type="button" data-tag="${esc(tag)}" aria-pressed="${tags.has(tag)}">${esc(subjectName(tag))}</button>`).join('');
    document.querySelectorAll('[data-tag]').forEach(button => button.onclick = () => {const tag = button.dataset.tag; tags.has(tag) ? tags.delete(tag) : tags.add(tag); filters(); results();});
  }

  function noteBlock(value) {
    const text = local(value).trim();
    return text ? `<div class="bm-note"><span class="bm-note-label">${tr('备注','Note')}</span><p>${inline(text)}</p></div>` : '';
  }

  const icons = {
    website:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18"/>',
    bilibili:'<rect x="3" y="7" width="18" height="13" rx="3"/><path d="m7 3 3 4m7-4-3 4M8 11v4m8-4v4m-6 2h4"/>',
    wechat:'<path d="M14 14c-1.5 1-3 1.5-5 1.5l-4 2 1-3C1 11 3 4 9 4c4 0 7 2.5 7 5"/><path d="M21 18c3-4 0-9-5-9-4 0-7 2.5-7 6s4 6 8 5l3 1-1-3"/><path d="M7 8h.1M12 8h.1M13 13h.1M18 13h.1"/>'
  };
  function channelsView(entry) {
    return (entry.channels || []).length ? `<div class="bm-channels">${entry.channels.map(channel => {
      const icon = `<svg class="bm-channel-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[channel.kind] || icons.website}</svg>`;
      const label = `<span class="bm-channel-label">${esc(local(channel.label))}</span>`;
      const url = safeURL(channel.url);
      if (url) return `<a class="bm-channel" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${icon}${label}<span class="bm-channel-arrow" aria-hidden="true">↗</span></a>`;
      if (channel.kind === 'wechat' && channel.accountName) return `<button type="button" class="bm-channel" data-wechat aria-expanded="false" aria-controls="bm-wechat-info">${icon}${label}</button>`;
      return '';
    }).join('')}</div>` : '';
  }

  function schoolView(entry) {
    const school = entry.kind === 'person' ? local(entry.school).trim() : '';
    return school ? `<p class="bm-school">${esc(school)}</p>` : '';
  }

  function editedView(entry) {
    const date = typeof entry.editedAt === 'string' ? entry.editedAt : '';
    return /^\d{4}-\d{2}-\d{2}$/.test(date)
      ? `<footer class="bm-dialog-meta"><span>${tr('编辑时间', 'Edited')}：<time datetime="${esc(date)}">${esc(date)}</time></span></footer>`
      : '';
  }

  // A single native dialog keeps the card grid still and the background inert.
  function openEntry(entry, resources, trigger) {
    activeDialog?.close();
    const dialog = document.createElement('dialog');
    dialog.id = 'bm-entry-dialog';
    dialog.className = 'bm-dialog';
    dialog.setAttribute('aria-labelledby', 'bm-entry-title');
    dialog.innerHTML = `<header class="bm-dialog-header"><div class="bm-dialog-heading"><div class="bm-card-titles"><h2 id="bm-entry-title" tabindex="-1">${entryHeading(entry)}</h2>${schoolView(entry)}${local(entry.fullName).trim() ? `<p class="bm-full-name">${esc(local(entry.fullName))}</p>` : ''}</div>${assetURL(entry.logo) ? `<img class="bm-logo" src="${esc(entry.logo)}" alt="" width="64" height="64">` : ''}</div><button class="bm-dialog-close" type="button" aria-label="${tr('关闭','Close')}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></header>
      <div class="bm-dialog-body">${channelsView(entry)}${wechatView(entry)}${noteBlock(entry.note)}<div class="bm-resource-list">${resources.map(resourceView).join('')}</div></div>${editedView(entry)}`;
    const scrollX = window.scrollX, scrollY = window.scrollY;
    const previousBodyStyle = document.body.getAttribute('style');
    const previousHtmlStyle = document.documentElement.getAttribute('style');
    const gutter = window.innerWidth - document.documentElement.clientWidth;
    const padding = parseFloat(getComputedStyle(document.body).paddingRight) || 0;
    let closed = false;
    const state = {close() {
      if (closed) return;
      closed = true;
      if (dialog.open) dialog.close();
      dialog.remove();
      if (previousBodyStyle === null) document.body.removeAttribute('style');
      else document.body.setAttribute('style', previousBodyStyle);
      if (previousHtmlStyle === null) document.documentElement.removeAttribute('style');
      else document.documentElement.setAttribute('style', previousHtmlStyle);
      window.scrollTo(scrollX, scrollY);
      if (trigger.isConnected) trigger.focus({preventScroll:true});
      if (activeDialog === state) activeDialog = null;
    }};
    activeDialog = state;
    document.body.append(dialog);
    document.documentElement.style.overflow = 'hidden';
    Object.assign(document.body.style, {position:'fixed', top:`-${scrollY}px`, left:`-${scrollX}px`, width:'100%', overflow:'hidden', paddingRight:`${padding + gutter}px`});
    dialog.querySelector('.bm-dialog-close').onclick = state.close;
    dialog.addEventListener('cancel', event => {event.preventDefault(); state.close();});
    dialog.addEventListener('keydown', event => {
      if (event.key === 'Escape') {event.preventDefault(); event.stopPropagation(); state.close();}
    }, true);
    dialog.addEventListener('close', state.close);
    const outside = event => {
      const rect = dialog.getBoundingClientRect();
      return event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom);
    };
    let startedOutside = false;
    dialog.addEventListener('pointerdown', event => {startedOutside = outside(event);});
    dialog.addEventListener('click', event => {if (startedOutside && outside(event)) state.close(); startedOutside = false;});
    dialog.querySelector('[data-wechat]')?.addEventListener('click', event => {
      const button = event.currentTarget, info = dialog.querySelector('#bm-wechat-info');
      info.hidden = !info.hidden;
      button.setAttribute('aria-expanded', String(!info.hidden));
      if (!info.hidden) info.scrollIntoView({block:'nearest'});
    });
    dialog.showModal();
    dialog.querySelector('#bm-entry-title').focus({preventScroll:true});
  }

  function wechatView(entry) {
    const channel = entry.channels?.find(item => item.kind === 'wechat' && !safeURL(item.url) && item.accountName);
    if (!channel) return '';
    return `<section id="bm-wechat-info" class="bm-wechat-info" aria-labelledby="bm-wechat-title" hidden><h3 id="bm-wechat-title">${tr('微信公众号','WeChat official account')}</h3><p class="bm-account-name">${esc(local(channel.accountName))}</p>${assetURL(channel.qr) ? `<img class="bm-wechat-qr" src="${esc(channel.qr)}" alt="${tr('公众号二维码','Official account QR code')}"><p>${tr('使用微信扫一扫，或保存图片后在微信中识别。','Scan in WeChat, or save the image and recognize it in WeChat.')}</p>` : `<p>${tr('在微信中搜索上方名称，选择「公众号」，找到对应账号。','Search for this name in WeChat and select Official Accounts.')}</p>`}</section>`;
  }

  function resourceView(resource) {
    const title = esc(local(resource.title)), url = safeURL(resource.url);
    const description = local(resource.description).trim();
    const labels = resource.subjects.map(subjectName);
    return `<section class="bm-resource"><h3>${url ? `<a class="bm-resource-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer"><span class="bm-resource-title">${title}</span><svg class="bm-external-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3h7v7m0-7L10 14"/><path d="M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5"/></svg></a>` : title}</h3>
      ${description ? `<p class="bm-description">${esc(description)}</p>` : ''}
      ${labels.length ? `<p class="bm-tags">${labels.map(esc).join(' · ')}</p>` : ''}
      ${resource.courses.length ? `<p class="bm-info">${tr('相关课程 / 讲义','Related courses / notes')}：${resource.courses.map(course => esc(local(course.title))).join(' · ')}</p>` : ''}
      ${noteBlock(resource.note)}</section>`;
  }

  function results() {
    const matched = data.map(entry => ({entry, resources: entry.resources.filter(resource => eligible(entry, resource))})).filter(item => item.resources.length);
    const count = matched.reduce((sum, item) => sum + item.resources.length, 0);
    document.querySelector('#bm-count').textContent = tr(`${matched.length} 组收藏 · ${count} 个链接`, `${matched.length} collections · ${count} links`);
    document.querySelector('#bm-results').innerHTML = matched.map(({entry, resources}) => `<article class="bm-card" data-entry="${esc(entry.id)}"><div class="bm-card-body">
      <div class="bm-card-heading"><div class="bm-card-titles"><p class="bm-category-name">${tr(...({person:['学者索引','SCHOLAR INDEX'],organization:['机构收藏','ORGANIZATIONS'],tool:['工具收藏','TOOLS']}[entry.kind] || ['网站收藏','WEBSITES']))}</p><h2><button type="button" class="bm-card-trigger" aria-haspopup="dialog" aria-label="${esc(tr('查看','View ') + entryTitle(entry) + tr('的链接',' links'))}">${entryHeading(entry)}</button></h2>${local(entry.fullName).trim() ? `<p class="bm-full-name">${esc(local(entry.fullName))}</p>` : ''}${local(entry.description).trim() ? `<p class="bm-card-summary">${esc(local(entry.description).trim())}</p>` : ''}</div>${assetURL(entry.logo) ? `<img class="bm-logo" src="${esc(entry.logo)}" alt="${esc(entryTitle(entry))}" width="64" height="64">` : ''}</div>
      <div class="bm-card-bottom"><div class="bm-tags">${[...new Set(resources.flatMap(resource => resource.types))].map(t => `<span>${esc(typeName(t))}</span>`).join('')}</div><span class="bm-card-end"><span class="bm-card-count">${resources.length} ${tr('个链接','links')}</span><span class="bm-card-action" aria-hidden="true">${tr('查看链接','View links')} <span class="bm-card-arrow">→</span></span></span></div>
      </div></article>`).join('') || `<div class="bm-empty">${tr('没有匹配项，请减少筛选条件。','No matches. Try fewer filters.')}</div>`;
    document.querySelectorAll('.bm-card-trigger').forEach(button => button.onclick = () => {
      const item = matched.find(item => item.entry.id === button.closest('.bm-card').dataset.entry);
      if (item) openEntry(item.entry, item.resources, button);
    });
    syncCardHeights();
  }

  document.addEventListener('site-render', event => {if (event.detail.page === 'bookmarks') {activeDialog?.close(); lang = event.detail.lang; if (data.length) mount();}});
  new MutationObserver(() => {lang = document.documentElement.lang.startsWith('en') ? 'en' : 'zh'; if (data.length) mount();}).observe(document.querySelector('main'), {childList:true});
  fetch('data/bookmarks.json', {cache:'no-store'}).then(response => {if (!response.ok) throw Error('HTTP ' + response.status); return response.json();}).then(value => {data = value; mount();}).catch(() => {const empty = document.querySelector('main .empty'); if (empty) empty.textContent = tr('资源数据加载失败。请通过 GitHub Pages 或本机 HTTP 服务打开页面，勿直接双击 HTML。','Could not load resources. Open via GitHub Pages or a local HTTP server.');});
})();

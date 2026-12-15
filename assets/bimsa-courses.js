/* Public reading edition. Course data remains in the HTML for portable hosting. */
(() => {
  'use strict';
  let lang = 'zh', opened = null;
  const pageSize = 40;
  let currentPage = 1, matchingEntries = [];
  const requiredResources = new Set();
  try { lang = localStorage.getItem('yunyin-language') === 'en' ? 'en' : 'zh'; } catch (_) {}
  const words = {
    reviewDate:['其中 50 项资源复核：2026-12-13','Resource review of 50 entries: 13 December 2026'],
    skip:['跳转到课程列表','Skip to course list'],back:['← 返回链接收藏','← Back to bookmarks'],
    title:['BIMSA 课程资源索引','BIMSA Course Resource Index'],subtitle:['从课程主页出发，查找录课与学习资料。','Find lecture recordings and study materials through the original course pages.'],
    curated:['雲隐整理','Curated by HiddenCloud'],snapshot:['资料核对于','Source pages checked'],origin:['根据 BIMSA 公开课程页面整理，便于检索已公开的学习资源。','An index of publicly available BIMSA course pages and learning resources.'],credit:['感谢授课教师与 BIMSA 分享课程资料。','With thanks to the instructors and BIMSA for sharing their teaching materials.'],
    statTotal:['课程条目','Course entries'],statVideo:['有录课入口','With video links'],statMaterials:['有课程资料入口','With course materials'],statBoth:['录课与课程资料都有','With both'],
    guide:['阅读说明与收录范围','How to use this index and what it covers'],
    guideScope:['本页展示 {count} 个有学习资源记录的课程条目，隐藏未记录到录课或资料入口的课程。仅有参考资料的条目保留，但不计入“含课程资料”筛选。短课、暑校等另有标注；内容与更新以原课程主页为准。','This catalogue shows {count} courses with recorded learning resources. Courses without recorded video or material links are omitted. Reference-only entries remain listed but do not meet the course-material requirement. Short courses and summer schools are marked; consult the original pages for updates.'],
    guideCounts:['录课显示“已提供入口 / 课程页所列课次”，不代表逐条验证可播放。资料数量合并展示，不将 Notes 与其 PDF 链接重复相加。已复核课程剔除失效或非课程文件，仅参考教材的条目另作标注；其余沿用原记录。资料数量不代表覆盖全部课次。','Recordings show provided links / sessions listed on the course page; playback is not individually verified. Material counts do not double-count Notes and their PDF links. Reviewed entries exclude unavailable or unrelated files and distinguish reference-only resources; other entries retain their original records. Counts do not establish complete coverage.'],
    guideLanguages:['英文课名保留课程主页原题，中文为辅助译名。详情提供课程资料及相关教学资源。','English titles follow the course pages, with supplementary Chinese translations. Details contain course materials and related teaching resources.'],
    guideSources:['原始入口：','Original directories: '],sourceActivities:['学术活动总览 ↗','Academic Activities ↗'],sourceCourses:['历年课程信息 ↗','Course Information Archive ↗'],
    searchLabel:['查找课程','Find a course'],reset:['清除筛选','Clear filters'],resources:['学习资源','Resources'],videoFilter:['含录课','Has recordings'],materialsFilter:['含课程资料','Has course materials'],resourceHint:['不选则显示全部；同时选中时，须同时满足两项。','No selection shows all courses; selecting both requires both resources.'],
    clickTitle:['点击课名访问原课程主页 ↗','Click a title to visit the original course page ↗'],mobileHint:['窄屏可左右滑动表格；翻页保留当前筛选。','On narrow screens, swipe the table sideways. Pagination preserves your filters.'],backTop:['↑ 返回顶部','↑ Back to top'],caption:['BIMSA 课程、录课与学习资料索引','BIMSA courses, recordings and study materials'],course:['课程名称 / 授课教师','Course / Instructor'],videoHeading:['录课\n已提供 / 所列课次','Recordings\nProvided / listed sessions'],materialsHeading:['学习资料','Materials'],code:['课程代码','Course code'],dates:['授课日期','Course dates'],extra:['资料与说明','Resources & notes'],details:['查看详情','Details'],closeDetails:['收起详情','Close details'],
    previous:['上一页','Previous'],next:['下一页','Next'],teacher:['授课教师：','Instructor: '],courseFiles:['课程资料','Course materials'],referenceFiles:['参考资料','References'],noMaterials:['未记录到课程资料入口','No course-material links recorded'],noExtra:['—','—'],
    empty:['没有找到匹配课程，请尝试其他关键词或减少筛选条件。','No matching courses. Try another keyword or fewer filters.'],appendix:['其他目录条目与不可访问页面（38 项）','Other directory entries and unavailable pages (38)'],appendixHelp:['原学术活动目录中另有未能完整确认的条目，包括会议、研讨班和缺少详情入口的活动。下列记录不作为主表课程总数的新增项；其中可能与主表的不可访问课程重叠。未确认不表示没有学习资源。','Some original directory entries could not be fully confirmed, including conferences, seminars and activities without detail links. They are not additional entries in the main course count and may overlap with the unavailable course above. Unconfirmed does not mean that no learning resources exist.']
  };
  const tr = key => words[key]?.[lang === 'en' ? 1 : 0] || key;
  const q = document.querySelector('#q'), count = document.querySelector('#count');
  const backLink = document.querySelector('.topnav > a');
  backLink.classList.add('catalog-back'); document.querySelector('.intro').prepend(backLink);
  function cleanDetails(row, detail) {
    const content = detail.querySelector('.detail-content');
    const teacherParagraph = [...content.querySelectorAll(':scope > p')].find(p => /^授课教师：/.test(p.textContent));
    const teacher = teacherParagraph?.textContent.replace(/^授课教师：/, '').trim() || '';
    for (const p of [...content.querySelectorAll(':scope > p')]) {
      const text = p.textContent.trim();
      if (/^(课程代码：|活动目录标题：|课程信息页标题：|收录说明：|目录原题：|资源复核（|授课教师：|资料来自本课程 Notes 栏|原先计入的 PDF 是课程二维码)/.test(text)
          || [...p.querySelectorAll('a')].some(a => /bimsa\.cn\/.*research_detail\//.test(a.href) || /^(教师公开主页|教师个人主页|教师主页)$/.test(a.textContent.trim()))) p.remove();
    }
    // Visitors use the course homepage for recordings; keep material shortcuts.
    for (const section of [...content.querySelectorAll(':scope > details')]) {
      const heading = section.querySelector('summary')?.textContent || '';
      if (/录课入口|未计入的异常资料入口/.test(heading)) {section.remove(); continue;}
      const title = document.createElement('p'); title.className = 'resource-section-title';
      title.dataset.i18n = /参考文献/.test(heading) ? 'referenceFiles' : 'courseFiles';
      section.querySelector('summary')?.remove();
      section.replaceWith(title, ...section.childNodes);
    }
    // Keep the useful outcome of the review, without publishing audit logs.
    const replacements = {
      Holandspemet:'教师个人课程页提供 1 份讲义草稿；另 12 个习题链接暂不可用。',
      AutforandEveUniLat:'05-19 的资料链接暂不可用，未计入资料数量。',
      tennetthy:'04-17 的文件为软件压缩包，未计入课程资料。',
      coharigrp:'另一个参考书旧链接暂不可用；4 项课程资料可访问。',
    };
    const code = row.querySelector('.course-code code').textContent;
    if (Object.hasOwn(replacements, code)) {
      [...content.querySelectorAll(':scope > p')].filter(p => !p.querySelector('a') && !p.dataset.i18n).forEach(p => p.remove());
      const note = document.createElement('p'); note.textContent = replacements[code]; content.prepend(note);
    }
    if (code === 'StaLea-Zen') [...content.querySelectorAll(':scope > p')].filter(p => p.textContent.startsWith('原记录为')).forEach(p => p.textContent='当前课程主页为 Stochastic Process（随机过程），并提供教师课程资料库。');
    if (row.dataset.materialStatus === 'reference') {
      [...content.querySelectorAll(':scope > p')].filter(p => p.textContent.startsWith('只有 Reference')).forEach(p => p.textContent='仅提供参考教材，未找到本课程公开讲义。');
    }
    return teacher;
  }
  function simplifyMaterials(row) {
    const cell = row.cells[2], text = cell.textContent;
    if (row.dataset.materials !== '1' && row.dataset.materialStatus !== 'reference') {
      cell.textContent='—'; cell.title=tr('noMaterials'); return;
    }
    const notes = text.match(/Notes\s*(\d+)项/), pdfs = text.match(/PDF\s*(\d+)链/), grey = text.match(/灰色\s*(\d+)/);
    if (notes || pdfs) {
      const total = Math.max(Number(notes?.[1] || 0), Number(pdfs?.[1] || 0));
      cell.textContent = `课程资料 ${total} 项`;
      // Format is supplementary, rather than a second competing total.
      if (notes && pdfs && Number(pdfs[1]) < total) {
        const hint=document.createElement('small'); hint.textContent=`其中 ${pdfs[1]} 项为 PDF`; cell.append(hint);
      }
    } else if (grey && row.dataset.materials !== '1') cell.textContent='—';
  }
  // Cache text once, so a long resource list does not need to be rescanned per key.
  const entries = [...document.querySelectorAll('#main tr[data-course-row]')].map(row => {
    const button = row.querySelector('[data-detail]'), detail = document.getElementById(button.dataset.detail);
    const code = row.querySelector('.course-code code').textContent;
    if (row.querySelector('.course-code code')?.textContent === 'TheofVisSol') {
      row.querySelector('.zh-title').textContent = '黏性解理论及其在 Hamilton–Jacobi、Bellman、Isaacs 和 Monge–Ampère 偏微分方程中的应用';
    }
    const recordingNote = row.cells[1].querySelector('small');
    if (recordingNote) {
      if (/未上传\s*0$/.test(recordingNote.textContent.trim())) recordingNote.remove();
      else recordingNote.textContent = recordingNote.textContent.replace('未上传', '未提供');
    }
    const dateCell = row.cells[4];
    const dates = dateCell.textContent.trim().match(/^(\d{4}-\d{2}-\d{2})\s*~\s*(\d{4}-\d{2}-\d{2})$/);
    if (dates) {
      const start = document.createElement('time'), end = document.createElement('time');
      start.dateTime = start.textContent = dates[1]; end.dateTime = end.textContent = dates[2];
      start.className = end.className = 'course-date';
      dateCell.replaceChildren(start, document.createTextNode(' – '), end);
    }
    const originalText = row.textContent + ' ' + detail.textContent;
    const teacher = cleanDetails(row, detail); simplifyMaterials(row);
    const hasExtra = Boolean(detail.querySelector('.detail-content').textContent.trim());
    if (!hasExtra) {button.hidden=true; const dash=document.createElement('span'); dash.textContent='—'; row.cells[5].append(dash);}
    return {row, button, detail, code, teacher, startDate: dates?.[1] || row.cells[4].textContent.match(/\d{4}-\d{2}-\d{2}/)?.[0] || '', text: (originalText + ' ' + row.textContent).normalize('NFKC').toLocaleLowerCase()};
  }).filter(entry => {
    const d = entry.row.dataset;
    const hasRecordedResource = d.video === '1' || d.materials === '1' || d.materialStatus === 'reference';
    if (!hasRecordedResource) { entry.row.remove(); entry.detail.remove(); }
    return hasRecordedResource;
  });
  // Newest opening dates first; ties retain the original directory order.
  entries.sort((a, b) => b.startDate.localeCompare(a.startDate));
  const orderedRows = document.createDocumentFragment();
  for (const entry of entries) orderedRows.append(entry.row, entry.detail);
  document.querySelector('#main tbody').append(orderedRows);
  // Change only the rendered catalogue; keep every source HTML record intact.
  document.querySelector('#scope')?.closest('.filter-row').remove();
  document.querySelector('.archive-note')?.remove();
  const resourceChoices = document.querySelector('#resources');
  resourceChoices.querySelectorAll('[data-resource="all"], [data-resource="both"]').forEach(button => button.remove());
  document.querySelector('[data-i18n="clickTitle"]')?.remove();
  document.querySelector('.mobile-hint')?.remove();
  const totals = [entries.length,
    entries.filter(e => e.row.dataset.video === '1').length,
    entries.filter(e => e.row.dataset.materials === '1').length,
    entries.filter(e => e.row.dataset.video === '1' && e.row.dataset.materials === '1').length];
  document.querySelectorAll('.stats strong').forEach((el, i) => el.textContent = String(totals[i]));
  const table = document.querySelector('#main'), tableWrap = table.closest('.table-wrap');
  const pagers = ['top', 'bottom'].map(position => {
    const nav=document.createElement('nav'); nav.className='course-pagination'; nav.dataset.position=position;
    nav.setAttribute('aria-label', '课程分页 / Course pages');
    if (position==='top') document.querySelector('.results-meta').after(nav); else tableWrap.after(nav);
    nav.addEventListener('click', event => {
      const button=event.target.closest('button[data-page]'); if (!button || button.disabled) return;
      currentPage=Number(button.dataset.page); closeEntry(opened); renderPage();
      tableWrap.scrollIntoView({block:'start',behavior:'auto'}); tableWrap.focus({preventScroll:true});
    });
    return nav;
  });
  const floatingHead = document.createElement('div');
  floatingHead.className = 'floating-course-head'; floatingHead.hidden = true;
  floatingHead.setAttribute('aria-hidden', 'true'); floatingHead.inert = true;
  const headTable = document.createElement('table');
  headTable.append(table.tHead.cloneNode(true)); floatingHead.append(headTable);
  document.body.append(floatingHead);
  const backTop = document.createElement('button');
  backTop.type = 'button'; backTop.className = 'back-top';
  backTop.dataset.i18n = 'backTop'; backTop.hidden = true;
  document.body.append(backTop);
  backTop.addEventListener('click', () => {
    window.scrollTo({top:0, behavior:'auto'});
    document.querySelector('.wordmark').focus({preventScroll:true});
  });
  let viewportFrame = null;
  function updateViewport() {
    viewportFrame = null;
    const bounds = tableWrap.getBoundingClientRect(), headHeight = table.tHead.getBoundingClientRect().height;
    floatingHead.hidden = bounds.top >= 0 || bounds.bottom <= 0;
    floatingHead.style.left = bounds.left + 'px';
    floatingHead.style.width = tableWrap.clientWidth + 'px';
    floatingHead.style.transform = `translateY(${Math.min(0, bounds.bottom - headHeight)}px)`;
    headTable.style.transform = `translateX(${-tableWrap.scrollLeft}px)`;
    backTop.hidden = window.scrollY < 600;
  }
  function scheduleViewport() {
    if (viewportFrame === null) viewportFrame = requestAnimationFrame(updateViewport);
  }
  function sizeHeader() {
    headTable.style.width = table.getBoundingClientRect().width + 'px';
    [...table.tHead.rows[0].cells].forEach((cell, i) => {
      headTable.tHead.rows[0].cells[i].style.width = cell.getBoundingClientRect().width + 'px';
    });
    scheduleViewport();
  }
  window.addEventListener('scroll', scheduleViewport, {passive:true});
  window.addEventListener('resize', sizeHeader);
  tableWrap.addEventListener('scroll', scheduleViewport, {passive:true});
  const tableSizeObserver = new ResizeObserver(sizeHeader);
  tableSizeObserver.observe(tableWrap); tableSizeObserver.observe(table.tHead);
  function closeEntry(entry, focus = false) {
    if (!entry) return;
    entry.detail.hidden = true; entry.row.classList.remove('expanded');
    entry.button.setAttribute('aria-expanded', 'false'); entry.button.textContent = tr('details');
    if (focus) entry.button.focus({preventScroll:true});
    if (opened === entry) opened = null;
  }
  function renderPage() {
    const total=matchingEntries.length, pages=Math.max(1,Math.ceil(total/pageSize));
    currentPage=Math.min(Math.max(currentPage,1),pages);
    const start=(currentPage-1)*pageSize, end=Math.min(start+pageSize,total);
    const visible=new Set(matchingEntries.slice(start,end));
    for (const entry of entries) {entry.row.hidden=!visible.has(entry); if(entry.row.hidden)closeEntry(entry);}
    count.textContent=lang==='zh' ? `${total} 门课程` : `${total} courses`;
    for (const nav of pagers) {
      nav.replaceChildren(); nav.hidden=total<=pageSize;
      const buttons=document.createElement('div'); buttons.className='pagination-buttons';
      const addButton=(label,page,disabled=false,active=false)=>{
        const b=document.createElement('button'); b.type='button'; b.textContent=label; b.dataset.page=page; b.disabled=disabled;
        if(active)b.setAttribute('aria-current','page'); buttons.append(b);
      };
      addButton(tr('previous'),currentPage-1,currentPage===1);
      const numbers=[...new Set([1,currentPage-1,currentPage,currentPage+1,pages].filter(p=>p>=1&&p<=pages))].sort((a,b)=>a-b);
      numbers.forEach((page,i)=>{
        if(i && page>numbers[i-1]+1){const gap=document.createElement('span');gap.textContent='…';buttons.append(gap);}
        addButton(String(page),page,false,page===currentPage);
      });
      addButton(tr('next'),currentPage+1,currentPage===pages); nav.append(buttons);
    }
    document.querySelector('#no-results').hidden = total > 0;
    scheduleViewport(); return total;
  }
  function filterRows(resetPage = true) {
    if(resetPage)currentPage=1;
    const terms = q.value.normalize('NFKC').toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
    matchingEntries=[];
    for (const entry of entries) {
      const d = entry.row.dataset;
      const hasResource = [...requiredResources].every(key => d[key] === '1');
      const match = hasResource && terms.every(term => entry.text.includes(term));
      if (match) matchingEntries.push(entry);
    }
    return renderPage();
  }
  function syncButtons() {
    resourceChoices.querySelectorAll('[data-resource]').forEach(b => {const active = requiredResources.has(b.dataset.resource); b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});
  }
  function displayTeacher(entry) {
    if(entry.teacherLabel)entry.teacherLabel.textContent=entry.teacherNames.map(name=>lang==='zh' ? name.zh || name.en : name.en || name.zh).join(lang==='zh' ? '、' : ', ');
  }
  function setTeacherNames(entry, names) {
    entry.teacherNames=names.map(name=>typeof name==='string' ? {zh:name,en:name} : name);
    entry.teacherLabel=document.createElement('small');entry.teacherLabel.className='course-teacher';
    entry.row.cells[0].append(entry.teacherLabel);displayTeacher(entry);
    entry.text+=' '+[...new Set(entry.teacherNames.flatMap(name=>[name.zh,name.en]).filter(Boolean))].join(' ').normalize('NFKC').toLocaleLowerCase();
  }
  function language() {
    document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
    document.title = tr('title') + (lang === 'zh' ? ' · 雲隐' : ' · HiddenCloud');
    document.querySelectorAll('[data-i18n]').forEach(e => e.textContent = tr(e.dataset.i18n).replace('{count}', entries.length));
    document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed',String(b.dataset.lang === lang)));
    entries.forEach(displayTeacher);
    q.placeholder = lang === 'zh' ? '搜索课名、授课教师或资料' : 'Search courses, instructors or materials';
    q.setAttribute('aria-label', tr('searchLabel'));
    if (opened) opened.button.textContent = tr('closeDetails');
    filterRows(false);
  }
  q.addEventListener('input',()=>filterRows());
  resourceChoices.querySelectorAll('[data-resource]').forEach(b => b.addEventListener('click',()=>{
    const key = b.dataset.resource;
    if (requiredResources.has(key)) requiredResources.delete(key); else requiredResources.add(key);
    syncButtons(); filterRows();
  }));
  document.querySelector('#reset').addEventListener('click',()=>{q.value='';requiredResources.clear();closeEntry(opened);syncButtons();filterRows();q.focus({preventScroll:true});});
  for (const entry of entries) entry.button.addEventListener('click',()=>{
    if (opened === entry) {closeEntry(entry);return;}
    closeEntry(opened); opened=entry; entry.detail.hidden=false;
    entry.row.classList.add('expanded');entry.button.setAttribute('aria-expanded','true');entry.button.textContent=tr('closeDetails');
    // Keep the start of the full-width detail panel in view on narrow screens.
    entry.row.closest('.table-wrap').scrollLeft=0;
  });
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&opened){closeEntry(opened,true);}});
  document.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click',()=>{lang=b.dataset.lang;try{localStorage.setItem('yunyin-language',lang);}catch(_){}language();}));
  syncButtons(); language(); sizeHeader();
  fetch('data/bimsa-course-teachers.json').then(response=>{if(!response.ok)throw new Error('Teacher data unavailable');return response.json();}).then(data=>{
    for(const entry of entries){
      const names=data.teachers?.[entry.code] || (entry.teacher ? [entry.teacher] : []);
      if(names.length)setTeacherNames(entry,names);
    }
    filterRows(false);
  }).catch(()=>{
    // Existing course-page names still work when the optional directory is unavailable.
    for(const entry of entries)if(entry.teacher && !entry.teacherLabel)setTeacherNames(entry,[entry.teacher]);
    filterRows(false);
  });
})();

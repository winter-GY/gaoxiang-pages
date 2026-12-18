
'use strict';

window.renderCourseStudy = (() => {
  const storageKey = 'gaoxiang-course-study-v1';
  const courses = window.STUDY_COURSES || [];
  const courseById = new Map(courses.map(course => [course.id,course]));
  const escape = value => String(value).replace(/[&<>"']/g,char =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
  const href = (course,page) => '#study/' + course.id + '/' + page;
  let memory = {};
  let storageOk = true;
  let readingZoom;
  const zoomLevels = [100,125,150,175,200];
  function readState() {
    try {
      const current = JSON.parse(localStorage.getItem(storageKey) || '{}');
      if (current && typeof current === 'object' && !Array.isArray(current)) memory = current;
    } catch {
      storageOk = false;
    }
    return memory;
  }
  function update(course, change) {
    const state = storageOk ? readState() : memory;
    const entry = state[course.id] ||= {last:1,pages:{}};
    change(entry);
    try {
      localStorage.setItem(storageKey,JSON.stringify(state));
      storageOk = true;
    } catch {
      storageOk = false;
    }
  }
  function validatePage(course,value,fallback=1) {
    const page = Number(value);
    return Number.isInteger(page) && page >= 1 && page <= course.pages ? page : fallback;
  }
  const original = (course,page) => escape(course.url) + '#page=' + page;
  function catalog(root,resources) {
    const state = readState();
    root.innerHTML = '<header class="course-intro"><h1>复习资料</h1>' +
      '<p class="muted">录播配套课件按系列和章节整理。打开课件后，可逐页阅读、做笔记和标记重点。</p></header>' +
      '<div class="section"><h2>录播课件</h2><label for="course-search" class="course-search">筛选课件或章节 ' +
      '<input id="course-search" type="search" placeholder="如：风险管理、论文"></label></div>' +
      '<div class="course-catalog">' + courses.map(course => {
        const entry = state[course.id];
        const next = validatePage(course,entry?.last,course.chapters[0]?.page || 1);
        return '<article class="card course-card" data-course="' + course.id + '"><div class="section">' +
          '<h3>' + escape(course.title) + '</h3><a class="btn primary" href="' + href(course,next) + '">' +
          (entry ? '继续学习' : '打开课件') + '</a></div><p class="muted">' + course.pages + ' 页' +
          (entry ? ' · 上次读到第 ' + next + ' 页' : '') + '</p><details><summary>章节目录</summary>' +
          '<div class="course-chapters">' + course.chapters.map(chapter => '<a href="' + href(course,chapter.page) + '">' +
          '<span>' + escape(chapter.title) + '</span><small>第 ' + chapter.page + ' 页</small></a>').join('') +
          '</div></details></article>';
      }).join('') + '</div><p class="note" id="course-no-results" hidden>没有匹配的课件或章节。</p>' +
      '<section class="course-extra"><h2>其他复习资料</h2><div class="resources">' + resources.map(resource =>
        '<a href="' + escape(resource.url) + '" target="_blank" rel="noopener">' + escape(resource.name) + '</a>'
      ).join('') + '</div></section>';
    root.querySelector('#course-search').addEventListener('input',event => {
      const query = event.target.value.trim().toLowerCase();
      let visible = 0;
      root.querySelectorAll('[data-course]').forEach(card => {
        const course = courseById.get(card.dataset.course);
        card.hidden = ![course.title,course.name,...course.chapters.map(chapter => chapter.title)]
          .some(text => text.toLowerCase().includes(query));
        if (!card.hidden) {
          visible++;
          if (query) card.querySelector('details').open = true;
        }
      });
      root.querySelector('#course-no-results').hidden = visible > 0;
    });
  }
  function reader(root,course,value) {
    const state = readState();
    const page = validatePage(course,value,validatePage(course,state[course.id]?.last));
    const entry = state[course.id]?.pages?.[page] || {note:'',marks:[]};
    const marks = Array.isArray(entry.marks) ? entry.marks : [];
    const chapter = [...course.chapters].reverse().find(ch => ch.page <= page);
    update(course,saved => { saved.last = page; });
    const pageLink = (target,label) => target < 1 || target > course.pages
      ? '<button class="btn" type="button" disabled>' + label + '</button>'
      : '<a class="btn" href="' + href(course,target) + '">' + label + '</a>';
    root.innerHTML = '<header class="session-head"><div><p class="muted">复习资料</p><h1>' +
      escape(course.title) + '</h1></div><div class="question-actions">' +
      '<a class="btn" href="' + original(course,page) + '" target="_blank" rel="noopener">原课件 PDF</a>' +
      '<a class="btn" href="#study">返回目录</a></div></header>' +
      '<div class="course-reader"><section class="practice"><div class="course-controls">' +
      '<label for="course-chapter">章节 <select id="course-chapter">' + course.chapters.map(ch =>
        '<option value="' + ch.page + '"' + (chapter === ch ? ' selected' : '') + '>' + escape(ch.title) + '</option>'
      ).join('') + '</select></label><form id="course-jump">' + pageLink(page-1,'上一页') +
      '<label class="course-page-number">页码 <input type="number" min="1" max="' + course.pages +
      '" step="1" required value="' + page + '"> / ' + course.pages + '</label>' +
      '<button class="btn" type="submit">跳转</button>' + pageLink(page+1,'下一页') + '</form></div>' +
      (chapter ? '<p class="course-review"><strong>复习提示</strong> ' + escape(chapter.review) + '</p>' : '') +
      '<div class="course-mark-tools"><button type="button" class="btn" id="course-marker" aria-pressed="false">高亮</button>' +
      '<button class="btn" id="course-note-jump" type="button">本页笔记</button>' +
      '<span class="muted" id="course-mark-hint">打开高亮后，拖动鼠标或手指框选重点。</span></div>' +
      '<div class="course-zoom" role="group" aria-label="课件缩放">' +
      '<button type="button" class="btn" id="course-zoom-out" aria-label="缩小课件">−</button>' +
      '<output id="course-zoom-level" aria-live="polite"></output>' +
      '<button type="button" class="btn" id="course-zoom-in" aria-label="放大课件">＋</button>' +
      '<button type="button" class="btn" id="course-zoom-fit">适合宽度</button></div>' +
      '<div class="course-viewport" tabindex="0" role="region" aria-label="课件页面"><div class="course-page"><img draggable="false" src="' + escape(window.studyAsset("课件页/" + course.id + "/" + page + ".jpg")) +
      '" alt="' + escape(course.title) + '，第 ' + page + ' 页">' +
      '<svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true"></svg></div></div>' +
      '<p class="note" id="course-load-error" hidden>此页图片加载失败，可打开原课件 PDF 阅读。</p>' +
      '<div class="footer-actions">' + pageLink(page-1,'上一页') + pageLink(page+1,'下一页') + '</div></section>' +
      '<aside class="sheet course-notes"><h2>第 ' + page + ' 页笔记</h2>' +
      '<label class="course-note-label" for="course-note">我的笔记</label>' +
      '<textarea id="course-note" rows="10" placeholder="记录本页重点、疑问或自己的理解。"></textarea>' +
      '<p class="muted" id="course-save-status" role="status"></p><h2>本页高亮</h2><div id="course-marks"></div></aside></div>';
    const notes = root.querySelector('#course-note');
    const status = root.querySelector('#course-save-status');
    const stage = root.querySelector('.course-page');
    const zoomOut = root.querySelector('#course-zoom-out');
    const zoomIn = root.querySelector('#course-zoom-in');
    const zoomLabel = root.querySelector('#course-zoom-level');
    const zoomFit = root.querySelector('#course-zoom-fit');
    const viewport = root.querySelector('.course-viewport');
    readingZoom ??= matchMedia('(max-width: 600px)').matches ? 1 : 0;
    function setZoom(index) {
      readingZoom = index;
      const percent = zoomLevels[index];
      stage.style.width = percent + '%';
      zoomLabel.textContent = percent + '%';
      zoomOut.disabled = index === 0;
      zoomIn.disabled = index === zoomLevels.length - 1;
      zoomFit.disabled = index === 0;
    }
    zoomOut.onclick = () => setZoom(readingZoom - 1);
    zoomIn.onclick = () => setZoom(readingZoom + 1);
    zoomFit.onclick = () => setZoom(0);
    setZoom(readingZoom);
    const overlay = stage.querySelector('svg');
    const image = stage.querySelector('img');
    const markList = root.querySelector('#course-marks');
    const marker = root.querySelector('#course-marker');
    const hint = root.querySelector('#course-mark-hint');
    const go = target => { location.hash = href(course,target); };
    let drawing = false;
    let drag = null;
    const statusText = () => {
      status.textContent = storageOk ? '笔记和高亮自动保存在当前浏览器' : '当前浏览器无法保存，暂只保留在本次打开的页面';
    };
    const save = change => {
      update(course,saved => {
        const target = saved.pages[page] ||= {note:'',marks:[]};
        change(target);
      });
      statusText();
    };
    notes.value = entry.note || '';
    statusText();
    notes.addEventListener('input',() => save(target => { target.note = notes.value; }));
    root.querySelector('#course-note-jump').onclick = () => notes.focus();
    root.querySelector('#course-chapter').onchange = event => go(Number(event.target.value));
    root.querySelector('#course-jump').onsubmit = event => {
      event.preventDefault();
      go(validatePage(course,event.currentTarget.querySelector('input').value,page));
    };
    const paint = () => {
      overlay.replaceChildren();
      for (const item of drag ? [...marks, drag.rect] : marks) {
        const rect = document.createElementNS('http://www.w3.org/2000/svg','rect');
        for (const key of ['x','y','width','height']) rect.setAttribute(key,item[key]);
        overlay.append(rect);
      }
    };
    function listMarks() {
      markList.innerHTML = marks.length ? marks.map((_,index) =>
        '<div class="course-mark-row"><span>高亮 ' + (index+1) +
        '</span><button type="button" class="btn" data-remove="' + index + '">移除</button></div>'
      ).join('') : '<p class="muted">本页还没有高亮。</p>';
    }
    markList.onclick = event => {
      const button = event.target.closest('[data-remove]');
      if (!button) return;
      marks.splice(Number(button.dataset.remove),1);
      save(target => { target.marks = [...marks]; });
      paint();
      listMarks();
    };
    marker.onclick = () => {
      drawing = !drawing;
      marker.setAttribute('aria-pressed',String(drawing));
      stage.classList.toggle('mark-active',drawing);
      hint.textContent = drawing ? '高亮已开启，拖动框选重点。再次点击可退出。' : '打开高亮后，拖动鼠标或手指框选重点。';
    };
    function point(event) {
      const box = stage.getBoundingClientRect();
      const clamp = value => Math.max(0,Math.min(1000,Math.round(1000*value)));
      return {x:clamp((event.clientX-box.left)/box.width),y:clamp((event.clientY-box.top)/box.height)};
    }
    stage.onpointerdown = event => {
      if (!drawing || drag || event.button !== 0 || !image.naturalWidth) return;
      event.preventDefault();
      const start = point(event);
      drag = {id:event.pointerId,start,rect:{...start,width:0,height:0}};
      stage.setPointerCapture(event.pointerId);
    };
    stage.onpointermove = event => {
      if (drag?.id !== event.pointerId) return;
      const end = point(event);
      const {x,y} = drag.start;
      drag.rect = {x:Math.min(x,end.x),y:Math.min(y,end.y),width:Math.abs(end.x-x),height:Math.abs(end.y-y)};
      paint();
    };
    stage.onpointerup = event => {
      if (drag?.id !== event.pointerId) return;
      stage.onpointermove(event);
      const rect = drag.rect;
      drag = null;
      if (rect.width >= 5 && rect.height >= 4) {
        marks.push(rect);
        save(target => { target.marks = [...marks]; });
        listMarks();
      }
      paint();
    };
    stage.onpointercancel = () => { drag = null; paint(); };
    image.onerror = () => {
      viewport.hidden = true;
      root.querySelector('#course-load-error').hidden = false;
      marker.disabled = true;
    };
    paint();
    listMarks();
  }
  return (root,resources,id,page) => {
    const course = courseById.get(id);
    if (course) reader(root,course,page);
    else catalog(root,resources);
  };
})();

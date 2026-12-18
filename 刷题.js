
'use strict';
const root = document.querySelector('#app');
const dataset = window.EXAM_DATA;
const STORE_KEY = 'gaoxiang-practice-v1';
const letters = ['A', 'B', 'C', 'D'];
const fresh = () => ({attempts:{}, saved:{}, written:{}, last:null});
let store = fresh();
let storageAvailable = true;
try {
  const previous = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
  if (previous && previous.attempts && previous.saved) store = {...fresh(), ...previous};
} catch {
  storageAvailable = false;
}
function persist() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch {
    storageAvailable = false;
  }
}
const keyFor = (paper, question) => paper.id + ':' + question.start;
const nameFor = question => question.start === question.end ? String(question.start) : question.start + '–' + question.end;
const numbers = question => Array.from({length: question.end - question.start + 1}, (_, i) => question.start + i);
const count = item => item.question.end - item.question.start + 1;
const attemptFor = item => store.attempts[item.key];
const hrefFor = (mode,item) => '#' + mode + '/' + item.paper.id + '/' + item.question.start;
const escaped = value => String(value).replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[character]);
const fileLink = (url,label,style='btn') => '<a class="' + style + '" href="' + escaped(url) + '" target="_blank" rel="noopener">' + escaped(label) + '</a>';
const progress = (done,total) => '<div class="progress" role="progressbar" aria-label="作答进度" aria-valuemin="0" aria-valuemax="' + total + '" aria-valuenow="' + done + '"><span style="width:' + (100*done/total) + '%"></span></div>';
const totalDone = items => items.reduce((sum,item) => sum + (attemptFor(item) ? count(item) : 0),0);
const totalCorrect = items => items.reduce((sum,item) => sum + (attemptFor(item)?.selected || '').split('').filter((x,i) => x === item.question.key[i]).length,0);
let paperFilter = 'all';
let presented = null;

if (!dataset || !dataset.papers?.length) {
  root.innerHTML = '<div class="panel"><h1>题库未加载</h1><p>请从“软考高项刷题”文件夹内打开“开始刷题.html”。</p></div>';
} else {
  const groups = new Map(dataset.papers.map(paper => [paper.id,paper.questions.map(question => ({
    paper,question,key:keyFor(paper,question)
  }))]));
  const all = [...groups.values()].flat();
  let activeReview = null;
  const wrongItems = () => all.filter(item => {
    const last = attemptFor(item);
    return last && last.selected !== item.question.key;
  });
  const savedItems = () => all.filter(item => store.saved[item.key]);
  const writtenHref = (mode,paper,index=0) => '#' + mode + '/' + paper.id + '/' + (index+1);
  const draftKey = (mode,paper,index) => mode + ':' + paper.id + ':' + index;

  function subjectLinks(paper,mode) {
    const first = groups.get(paper.id);
    const next = first.find(item => !attemptFor(item)) || first[0];
    const links = [
      ['p',hrefFor('p',next),'综合知识'],
      ['case',writtenHref('case',paper),'案例分析'],
      ['essay',writtenHref('essay',paper),'论文']
    ];
    return '<nav class="subjects" aria-label="本套试卷科目">' + links.map(([id,url,title]) =>
      '<a href="' + url + '"' + (mode === id ? ' aria-current="page"' : '') + '>' + title + '</a>'
    ).join('') + '</nav>';
  }
  const showPractice = (mode,list,item) => {
    if (!item) {
      root.innerHTML = '<h1>' + (mode === 'wrong' ? '错题本' : '收藏') + '</h1><div class="panel"><h2>' +
        (mode === 'wrong' ? '目前没有待重做的错题' : '还没有收藏题目') +
        '</h2><p class="muted">' + (mode === 'wrong' ? '答错的题会自动收录，重新答对后移出。' : '刷题时点击“收藏”，这里就能快速找到。') +
        '</p><div class="card-actions"><a class="btn primary" href="#papers">去刷题</a></div></div>';
      presented = null;
      return;
    }
    const view = {mode,list,item,draft:{},result:null};
    if (presented?.mode === mode && presented.item.key === item.key) {
      view.draft = presented.draft;
      view.result = presented.result;
    }
    presented = view;
    if (mode === 'p') {
      store.last = item.key;
      persist();
    }
    renderPractice(view);
  };

  function renderOverview() {
    presented = null;
    const latest = all.find(item => item.key === store.last) || all[0];
    const done = totalDone(all);
    const correct = totalCorrect(all);
    const years = [...new Set(dataset.papers.map(paper => '20' + paper.id.slice(0,2)))];
    const papers = dataset.papers.filter(paper => paperFilter === 'all' || ('20' + paper.id.slice(0,2)) === paperFilter);
    const yearOptions = years.map(year => '<option value="' + year + '"' + (paperFilter === year ? ' selected' : '') + '>' + year + ' 年</option>').join('');
    root.innerHTML = '<section class="hero"><div><h1>信息系统项目管理师</h1><p>按套练习综合知识、案例分析和论文。</p></div>' +
      '<a class="btn" href="' + hrefFor('p',latest) + '">' + (store.last ? '继续上次练习' : '开始刷题') + '</a></section>' +
      (!storageAvailable ? '<p class="note">当前浏览器无法在本机保存进度，关闭页面后记录会清空。</p>' : '') +
      '<section class="stats" aria-label="练习统计"><div class="stat"><strong>' + dataset.papers.length +
      '</strong><span>套历年真题</span></div><div class="stat"><strong>' + done + ' / ' + all.reduce((sum,item) => sum+count(item),0) +
      '</strong><span>已作答小题</span></div><div class="stat"><strong>' + (done ? Math.round(100*correct/done) + '%' : '—') +
      '</strong><span>最近一次作答正确率</span></div></section>' +
      '<div class="section"><h2>历年真题</h2><label>年份 <select id="year"><option value="all">全部</option>' + yearOptions + '</select></label></div>' +
      '<div class="grid">' + papers.map(paper => {
        const items = groups.get(paper.id);
        const completed = totalDone(items);
        const next = items.find(x => !attemptFor(x)) || items[0];
        return '<article class="card"><h3>' + escaped(paper.name) + '</h3>' + progress(completed,75) +
          '<p class="muted">综合知识已答 ' + completed + ' / 75</p><div class="card-actions"><a class="btn primary" href="' +
          hrefFor('p',next) + '">' + '综合知识' + '</a>' +
          '<a class="btn" href="' + writtenHref('case',paper) + '">案例分析</a>' +
          '<a class="btn" href="' + writtenHref('essay',paper) + '">论文</a></div><div class="paper-files">' +
          fileLink(paper.exam,'整卷题目','textlink') + fileLink(paper.answer,'整卷解析','textlink') + '</div></article>';
      }).join('') + '</div>';
    root.querySelector('#year').onchange = event => {
      paperFilter = event.target.value;
      renderOverview();
      root.querySelector('#year').focus();
    };
  }

  function renderPractice(view) {
    const {mode,list,item,draft,result} = view;
    const {paper,question} = item;
    const index = list.indexOf(item);
    const previous = list[index-1];
    const next = list[index+1];
    const attempt = attemptFor(item);
    const n = numbers(question);
    const label = nameFor(question);
    const caption = mode === 'wrong' ? '错题重做' : mode === 'saved' ? '收藏练习' : paper.name;
    const title = mode === 'p' ? '综合知识' : paper.name + ' · 综合知识';
    const source = paper.answer + (question.page ? '#page=' + question.page : '');
    const questionNotice = paper.id === '2505-1' && question.start === 72
      ? '<p class="note">原卷末两个选项均标为 C。请按选项位置依次使用 A、B、C、D 作答。</p>' : '';
    root.innerHTML = '<div class="session-head"><div><p class="muted">' + escaped(caption) + '</p><h1>' +
      escaped(title) + '</h1></div><div class="card-actions"><a class="btn" href="#papers">返回真题</a></div></div>' +
      subjectLinks(paper,'p') + '<div class="workspace"><article class="practice"><div class="paper-title"><h2>第 ' + label + ' 题</h2>' +
      '<div class="question-actions">' + fileLink(question.image,'放大题图','textlink') + '<button class="btn" type="button" id="favorite" aria-pressed="' + Boolean(store.saved[item.key]) + '">' +
      (store.saved[item.key] ? '已收藏' : '收藏') + '</button></div></div>' +
      '<div class="prompt"><img src="' + escaped(question.image) + '" alt="第 ' + label +
      ' 题的原卷题干、选项及图表"></div>' + questionNotice +
      '<form id="attempt-form">' + n.map(number => '<fieldset><legend>' + (n.length === 1 ? '选择答案' : '第 ' + number + ' 题') +
      '</legend><div class="answers">' + letters.map(letter => '<label class="answer"><input type="radio" name="q' + number +
      '" value="' + letter + '"' + (draft[number] === letter ? ' checked' : '') + (result ? ' disabled' : '') +
      ' required>' + letter + '</label>').join('') + '</div></fieldset>').join('') +
      (result ? '<div class="feedback' + (result === 'correct' ? '' : ' error') +
      '" role="status" tabindex="-1" id="feedback"><strong>' + (result === 'correct' ? '答对了' : '本次未全答对') +
      '</strong><p>参考答案 ' + n.map((number,i) => number + ' ' + question.key[i]).join('   ·   ') + '</p>' +
      fileLink(source,'查看原卷解析','textlink') + '</div>' : (attempt ? '<p class="muted">上次作答 ' + attempt.selected.split('').join('、') +
      '，可重新提交。</p>' : '')) +
      '<div class="footer-actions"><div class="card-actions">' +
      (previous ? '<a class="btn" href="' + hrefFor(mode,previous) + '">上一题</a>' : '') +
      (next ? '<a class="btn' + (result ? ' primary' : '') + '" href="' + hrefFor(mode,next) + '">下一题</a>' : '') + '</div>' +
      (result ? '<button type="button" class="btn" id="retry">重做本题</button>' :
      '<button class="btn primary" type="submit">提交答案</button>') + '</div></form>' +
      (result && !next ? '<div class="end">已到本组最后一题。 <a class="textlink" href="#wrong">查看错题本</a></div>' : '') +
      '</article><aside class="sheet"><h2>答题卡</h2><div class="tiles">' +
      list.map(entry => {
        const last = attemptFor(entry);
        const state = last ? last.selected === entry.question.key ? ' good' : ' bad' : '';
        return '<a class="tile' + state + '" href="' + hrefFor(mode,entry) + '" title="' + escaped(entry.paper.name + ' 第 ' + nameFor(entry.question) + ' 题') +
          '"' + (entry.key === item.key ? ' aria-current="step"' : '') + '>' + nameFor(entry.question) + '</a>';
      }).join('') + '</div><p class="muted">已答 ' + totalDone(list) + ' / ' + list.reduce((sum,entry) => sum + count(entry),0) + ' 小题</p></aside></div>';
    root.querySelector('#favorite').onclick = event => {
      if (store.saved[item.key]) delete store.saved[item.key];
      else store.saved[item.key] = true;
      persist();
      event.currentTarget.setAttribute('aria-pressed',String(Boolean(store.saved[item.key])));
      event.currentTarget.textContent = store.saved[item.key] ? '已收藏' : '收藏';
    };
    const form = root.querySelector('#attempt-form');
    form.onchange = event => {
      const radio = event.target;
      if (radio.matches('input[type=radio]')) draft[Number(radio.name.slice(1))] = radio.value;
    };
    form.onsubmit = event => {
      event.preventDefault();
      const values = new FormData(form);
      const selected = n.map(number => values.get('q' + number)).join('');
      if (selected.length !== n.length) return;
      view.result = selected === question.key ? 'correct' : 'wrong';
      store.attempts[item.key] = {selected};
      persist();
      renderPractice(view);
      refreshNavigation(mode);
      root.querySelector('#feedback').focus({preventScroll:true});
    };
    const retry = root.querySelector('#retry');
    if (retry) retry.onclick = () => {
      view.draft = {};
      view.result = null;
      renderPractice(view);
      root.querySelector('input[type=radio]').focus({preventScroll:true});
    };
  }

  function renderWritten(mode,paper,index) {
    presented = null;
    const isCase = mode === 'case';
    const title = isCase ? '案例分析' : '论文';
    const items = isCase ? paper.cases : paper.essays;
    if (!items?.length) {
      root.innerHTML = '<div class="panel"><h1>本套题暂无' + title + '</h1><a href="#papers" class="textlink">返回真题</a></div>';
      return;
    }
    index = Number.isInteger(index) && index >= 0 && index < items.length ? index : 0;
    const item = items[index];
    const key = draftKey(mode,paper,index);
    const record = store.written[key] || {text:'', done:false};
    const source = item.ref ? paper.answer + '#page=' + item.ref : null;
    const refLink = source ? fileLink(source,isCase ? '查看参考答案' : '查看原卷论文解析')
      : '<a class="btn" href="#study">查看论文复习资料</a>';
    const exerciseTitle = isCase ? item.title + (item.score ? ' · ' + item.score + ' 分' : '') : item.title;
    const next = index < items.length-1 ? '<a class="btn" href="' + writtenHref(mode,paper,index+1) + '">下一题</a>' : '';
    root.innerHTML = '<div class="session-head"><div><p class="muted">' + escaped(paper.name) + '</p><h1>' + title +
      '</h1></div><div class="card-actions"><a class="btn" href="#papers">返回真题</a></div></div>' +
      subjectLinks(paper,mode) +
      '<div class="workspace"><article class="practice written"><div class="paper-title"><h2>' + escaped(exerciseTitle) +
      '</h2>' + fileLink(paper.exam + '#page=' + paper.casePage,'打开原卷','textlink') + '</div>' +
      '<div class="prompt">' + item.images.map((url,i) =>
        '<a class="written-image" href="' + escaped(url) + '" target="_blank" rel="noopener" aria-label="放大第 ' + (i+1) +
        ' 张题图"><img src="' + escaped(url) + '" alt="' + escaped(item.title) + '题干及图表，第 ' + (i+1) + ' 张"></a>'
      ).join('') + '</div>' +
      '<div class="section draft-head"><label for="written-answer"><strong>' + (isCase ? '我的作答' : '我的论文') +
      '</strong></label><span id="draft-status" class="muted" role="status"></span></div>' +
      '<textarea id="written-answer" rows="' + (isCase ? 8 : 15) + '" spellcheck="false" placeholder="' +
      (isCase ? '可按问题编号分段作答。' : '可先写提纲，再补充正文。') + '"></textarea>' +
      '<div class="footer-actions"><div class="card-actions">' + refLink + '</div><div class="card-actions">' + next +
      '<button id="written-done" class="btn primary" type="button" aria-pressed="' + record.done + '">' +
      (record.done ? '取消完成标记' : '标记已完成') + '</button></div></div>' +
      '</article><aside class="sheet"><h2>' + (isCase ? '案例题' : '论文题目') +
      '</h2><div class="written-list">' + items.map((entry,i) => {
        const state = store.written[draftKey(mode,paper,i)];
        return '<a href="' + writtenHref(mode,paper,i) + '"' + (i === index ? ' aria-current="step"' : '') +
          '><span>' + escaped(entry.title) + '</span><small id="written-state-' + i + '">' +
          (state?.done ? '已完成' : state?.text ? '有草稿' : '待练习') + '</small></a>';
      }).join('') + '</div></aside></div>';
    const textarea = root.querySelector('#written-answer');
    const status = root.querySelector('#draft-status');
    const state = root.querySelector('#written-state-' + index);
    const done = root.querySelector('#written-done');
    textarea.value = record.text;
    function updateStatus() {
      const chars = record.text.replace(/\s/g,'').length;
      status.textContent = chars + ' 字 · ' + (storageAvailable ? '保存于当前浏览器' : '当前浏览器无法保存');
      state.textContent = record.done ? '已完成' : record.text ? '有草稿' : '待练习';
    }
    function saveDraft() {
      store.written[key] = record;
      persist();
      updateStatus();
    }
    textarea.addEventListener('input',() => {
      record.text = textarea.value;
      saveDraft();
    });
    done.addEventListener('click',() => {
      record.done = !record.done;
      done.setAttribute('aria-pressed',String(record.done));
      done.textContent = record.done ? '取消完成标记' : '标记已完成';
      saveDraft();
    });
    updateStatus();
  }

  function renderStudy(id,page) {
    presented = null;
    window.renderCourseStudy(root,dataset.study,id,page);
  }

  function refreshNavigation(mode) {
    const current = ['p','case','essay'].includes(mode) ? 'papers' : mode;
    document.querySelectorAll('nav a').forEach(link => {
      if (link.hash === '#' + current) link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    });
    const wrong = wrongItems().length;
    document.querySelector('#wrong-count').textContent = wrong ? '(' + wrong + ')' : '';
  }

  function route() {
    const [mode,id,start] = (location.hash.slice(1) || 'papers').split('/');
    refreshNavigation(mode);
    if (mode !== 'wrong' && mode !== 'saved') activeReview = null;
    if (mode === 'study') renderStudy(id,start);
    else if (['case','essay'].includes(mode) && groups.has(id)) {
      renderWritten(mode,groups.get(id)[0].paper,Number(start)-1);
    } else if (mode === 'p' && groups.has(id)) {
      const list = groups.get(id);
      showPractice(mode,list,list.find(entry => entry.question.start === Number(start)) || list[0]);
    } else if (mode === 'wrong' || mode === 'saved') {
      if (!activeReview || activeReview.mode !== mode || !id) {
        activeReview = {mode,list:mode === 'wrong' ? wrongItems() : savedItems()};
      }
      const {list} = activeReview;
      showPractice(mode,list,list.find(entry => entry.paper.id === id && entry.question.start === Number(start)) || list[0]);
    } else renderOverview();
    window.scrollTo(0,0);
    root.focus({preventScroll:true});
  }

  document.querySelectorAll('nav a').forEach(link => {
    link.addEventListener('click',event => {
      if (link.hash === location.hash) {
        event.preventDefault();
        route();
      }
    });
  });
  window.addEventListener('hashchange',route);
  route();
}

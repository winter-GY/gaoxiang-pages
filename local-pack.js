'use strict';

const mount = document.getElementById('app');
mount.innerHTML = '<section class="panel"><h1>高项刷题</h1>' +
  '<p>选择你的 .study 学习资料包，即可在此设备上使用题库和课件。文件仅在浏览器内读取。</p>' +
  '<p><label for="study-pack">学习资料包</label><br><input id="study-pack" type="file" accept=".study"></p>' +
  '<p id="pack-status" role="status"></p></section>';

function loadScript(src) {
  return new Promise((resolve,reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

const picker = document.getElementById('study-pack');
picker.addEventListener('change', async () => {
  const file = picker.files[0];
  if (!file) return;
  const status = document.getElementById('pack-status');
  picker.disabled = true;
  status.textContent = '正在读取目录…';
  try {
    const sizeText = await file.slice(0,13).text();
    if (!/^\d{12}\n$/.test(sizeText)) throw Error('文件格式无效');
    const size = Number(sizeText);
    if (size < 2 || size > 8000000 || 13 + size > file.size) throw Error('目录长度无效');
    const header = JSON.parse(await file.slice(13,13+size).text());
    if (header.version !== 1 || !Array.isArray(header.exams?.papers) ||
        !Array.isArray(header.courses) || !header.assets) throw Error('资料目录无效');
    const urls = new Map();
    window.studyAsset = name => {
      if (urls.has(name)) return urls.get(name);
      const asset = header.assets[name];
      if (!Array.isArray(asset)) return '';
      const [start,length,type] = asset;
      if (!Number.isSafeInteger(start) || !Number.isSafeInteger(length) ||
          start < 0 || length < 1 || 13 + size + start + length > file.size ||
          !['image/jpeg','application/pdf'].includes(type)) return '';
      const blob = file.slice(13+size+start,13+size+start+length,type);
      const url = URL.createObjectURL(blob);
      urls.set(name,url);
      return url;
    };
    const bindFile = (item,key) => {
      const name = item[key];
      Object.defineProperty(item,key,{get:() => window.studyAsset(name)});
    };
    for (const paper of header.exams.papers) {
      for (const key of ['exam','answer']) bindFile(paper,key);
      for (const question of paper.questions) bindFile(question,'image');
      for (const item of [...paper.cases,...paper.essays]) {
        item.images.forEach((_,i) => bindFile(item.images,i));
      }
    }
    for (const item of [...header.exams.study,...header.courses]) bindFile(item,'url');
    window.EXAM_DATA = header.exams;
    window.STUDY_COURSES = header.courses;
    await loadScript('课件学习.js');
    await loadScript('刷题.js');
  } catch {
    status.textContent = '无法读取资料包，请重新选择完整的 gaoxiang-private.study 文件。';
    picker.disabled = false;
  }
});

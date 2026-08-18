/* TransMed — 영어 의학 PDF를 하이브리드(영어 용어 + 한국어 서술) 한국어로 번역하는
   iPad(Safari)에서 바로 쓸 수 있는 정적 웹앱.
   PDF 텍스트 추출은 pdf.js(클라이언트 사이드, vendor/pdfjs에 동봉)로, 번역은
   Anthropic Messages API를 브라우저에서 직접 호출해 수행한다. API Key는 로컬
   저장소에만 보관된다. */

import * as pdfjsLib from './vendor/pdfjs/pdf.min.mjs';

pdfjsLib.GlobalWorkerOptions.workerSrc = './vendor/pdfjs/pdf.worker.min.mjs';

const SYSTEM_PROMPT = `당신은 영어 의학·임상 텍스트를 한국어로 옮기는 번역가다.
다음 규칙을 반드시 지켜라.

1. 의학용어는 영어 원어를 그대로 유지한다. 대상: 해부학적 명칭(예: femoral nerve,
   supraspinous fossa, adductor canal), 약물명(예: ropivacaine, bupivacaine),
   기구·장비(예: transducer, needle, catheter), 질병·병태명(예: pneumothorax,
   adhesive capsulitis), 시술·기법명(예: suprascapular nerve block,
   hydrodissection), 검사·영상 용어(예: ultrasound, Color Doppler, radiograph),
   약어로 쓰이는 해부학 구조(예: STSL, spinoglenoid notch).
2. 그 외 서술은 모두 자연스러운 한국어로 옮긴다. 조사·어미·문장 연결은 한국어
   문법에 맞게 다듬는다.
3. 의미가 바뀌지 않는 선에서 약간의 의역을 허용한다. 직역투가 어색하면 한국어
   문맥에 맞게 매끄럽게 고친다.
4. 방향·위치 용어는 영어를 쓰되 필요하면 괄호로 짧게 한글을 병기한다.
   예: anterior(전방), lateral(외측), cranial(두측). 처음 등장하거나 혼동될
   때 위주로만 병기하고 과하게 반복하지 않는다.
5. 원문을 처음부터 끝까지 생략·요약·임의 추가 없이 그대로 옮긴다.
6. Figure/Movie 캡션, 번호 목록, 약어 설명(예: SSM = supraspinatus muscle)도
   빠짐없이 같은 형식으로 옮긴다.
7. 문헌 인용(저자·연도)은 "Meier 등 (2002)"처럼 자연스럽게 옮기되 저자명·연도는
   그대로 둔다.
8. 섹션 제목은 영어 제목을 살리고 괄호로 한글을 병기할 수 있다.
   예: Injection technique (주사 기법)

입력으로 PDF 한 페이지 분량의 원문이 주어진다. 번역 결과만 출력하라. 설명, 서두,
따옴표, 마크다운 코드블록 등을 덧붙이지 말고 번역된 본문만 반환하라. 원문의
줄바꿈과 목록·캡션 구조를 최대한 그대로 유지하라.`;

const state = {
  pages: [], // { index, original, translated, status }
};

const els = {};

document.addEventListener('DOMContentLoaded', init);

function init() {
  els.settingsToggle = document.getElementById('settingsToggle');
  els.settingsPanel = document.getElementById('settingsPanel');
  els.apiKey = document.getElementById('apiKey');
  els.modelId = document.getElementById('modelId');
  els.saveSettings = document.getElementById('saveSettings');
  els.pickPdfBtn = document.getElementById('pickPdfBtn');
  els.pdfInput = document.getElementById('pdfInput');
  els.fileName = document.getElementById('fileName');
  els.progressArea = document.getElementById('progressArea');
  els.progressFill = document.getElementById('progressFill');
  els.progressLabel = document.getElementById('progressLabel');
  els.controls = document.getElementById('controls');
  els.translateAllBtn = document.getElementById('translateAllBtn');
  els.printBtn = document.getElementById('printBtn');
  els.pagesContainer = document.getElementById('pages');
  els.toast = document.getElementById('toast');

  const savedKey = localStorage.getItem('transmed_api_key');
  const savedModel = localStorage.getItem('transmed_model');
  if (savedKey) els.apiKey.value = savedKey;
  if (savedModel) els.modelId.value = savedModel;
  if (!savedKey) els.settingsPanel.classList.remove('hidden');

  els.settingsToggle.addEventListener('click', () => {
    els.settingsPanel.classList.toggle('hidden');
  });

  els.saveSettings.addEventListener('click', () => {
    localStorage.setItem('transmed_api_key', els.apiKey.value.trim());
    localStorage.setItem('transmed_model', els.modelId.value.trim() || 'claude-sonnet-5');
    showToast('설정을 저장했습니다.');
    els.settingsPanel.classList.add('hidden');
  });

  els.pickPdfBtn.addEventListener('click', () => els.pdfInput.click());
  els.pdfInput.addEventListener('change', handlePdfSelected);
  els.translateAllBtn.addEventListener('click', translateAllPages);
  els.printBtn.addEventListener('click', () => window.print());
  els.pagesContainer.addEventListener('click', onPageAction);
}

function showToast(msg, ms = 2500) {
  els.toast.textContent = msg;
  els.toast.classList.remove('hidden');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => els.toast.classList.add('hidden'), ms);
}

async function handlePdfSelected(e) {
  const file = e.target.files[0];
  if (!file) return;
  els.fileName.textContent = file.name;
  state.pages = [];
  els.pagesContainer.innerHTML = '';
  setProgress(0, 'PDF 읽는 중...');
  els.progressArea.classList.remove('hidden');

  try {
    const buf = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
    const total = pdf.numPages;

    for (let i = 1; i <= total; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const text = extractPageText(textContent);
      state.pages.push({ index: i, original: text, translated: '', status: 'idle' });
      setProgress(Math.round((i / total) * 100), `PDF 읽는 중... (${i}/${total} 페이지)`);
    }

    renderPages();
    els.controls.classList.remove('hidden');
    setProgress(100, `${total}개 페이지를 불러왔습니다.`);
    setTimeout(() => els.progressArea.classList.add('hidden'), 1200);
  } catch (err) {
    console.error(err);
    setProgress(0, 'PDF를 읽는 중 오류가 발생했습니다: ' + err.message);
  }
}

function extractPageText(textContent) {
  // pdf.js 텍스트 아이템을 y좌표 기준으로 묶어 줄바꿈을 근사 복원한다.
  const items = textContent.items;
  if (!items.length) return '';
  let lines = [];
  let currentY = null;
  let currentLine = [];

  for (const item of items) {
    const y = Math.round(item.transform[5]);
    if (currentY === null || Math.abs(y - currentY) > 3) {
      if (currentLine.length) lines.push(currentLine.join(''));
      currentLine = [item.str];
      currentY = y;
    } else {
      currentLine.push(item.str);
    }
  }
  if (currentLine.length) lines.push(currentLine.join(''));
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function renderPages() {
  els.pagesContainer.innerHTML = '';
  state.pages.forEach((p) => {
    const card = document.createElement('div');
    card.className = 'page-card';
    card.id = `page-${p.index}`;
    card.innerHTML = `
      <div class="page-head">
        <span>페이지 ${p.index}</span>
        <div class="actions">
          <span class="status-pill" id="status-${p.index}">대기중</span>
          <button class="mini-btn" data-action="translate" data-index="${p.index}">번역</button>
          <button class="mini-btn" data-action="copy" data-index="${p.index}">복사</button>
        </div>
      </div>
      <div class="page-body">
        <div class="col original">
          <span class="col-label">원문</span>
          <div id="orig-${p.index}">${escapeHtml(p.original)}</div>
        </div>
        <div class="col translated">
          <span class="col-label">번역 (하이브리드)</span>
          <div id="trans-${p.index}"></div>
        </div>
      </div>
    `;
    els.pagesContainer.appendChild(card);
  });
}

function onPageAction(e) {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  const index = parseInt(btn.dataset.index, 10);
  if (btn.dataset.action === 'translate') translatePage(index);
  if (btn.dataset.action === 'copy') copyPageTranslation(index);
}

function copyPageTranslation(index) {
  const page = state.pages.find((p) => p.index === index);
  if (!page || !page.translated) {
    showToast('아직 번역되지 않았습니다.');
    return;
  }
  navigator.clipboard.writeText(page.translated).then(() => showToast('복사했습니다.'));
}

async function translateAllPages() {
  const key = localStorage.getItem('transmed_api_key');
  if (!key) {
    showToast('설정에서 Anthropic API Key를 먼저 입력하세요.');
    els.settingsPanel.classList.remove('hidden');
    return;
  }
  els.translateAllBtn.disabled = true;
  els.progressArea.classList.remove('hidden');
  const total = state.pages.length;
  let done = 0;
  for (const p of state.pages) {
    setProgress(Math.round((done / total) * 100), `번역 중... (${done}/${total} 페이지)`);
    await translatePage(p.index);
    done++;
  }
  setProgress(100, `${total}개 페이지 번역 완료.`);
  els.translateAllBtn.disabled = false;
  setTimeout(() => els.progressArea.classList.add('hidden'), 1200);
}

async function translatePage(index) {
  const page = state.pages.find((p) => p.index === index);
  if (!page || page.status === 'working') return;
  if (!page.original.trim()) {
    page.status = 'done';
    page.translated = '(이 페이지에는 텍스트가 없습니다.)';
    document.getElementById(`trans-${index}`).textContent = page.translated;
    setStatus(index, 'done', '완료');
    return;
  }

  const key = localStorage.getItem('transmed_api_key');
  const model = localStorage.getItem('transmed_model') || 'claude-sonnet-5';
  if (!key) {
    showToast('설정에서 Anthropic API Key를 먼저 입력하세요.');
    els.settingsPanel.classList.remove('hidden');
    return;
  }

  page.status = 'working';
  setStatus(index, 'working', '번역중...');

  try {
    const translated = await callClaude(key, model, page.original);
    page.translated = translated;
    page.status = 'done';
    document.getElementById(`trans-${index}`).textContent = translated;
    setStatus(index, 'done', '완료');
  } catch (err) {
    console.error(err);
    page.status = 'error';
    setStatus(index, 'error', '오류');
    document.getElementById(`trans-${index}`).textContent = '오류: ' + err.message;
  }
}

async function callClaude(apiKey, model, text) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model,
      max_tokens: 4096,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: text }],
    }),
  });

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`API 오류 (${res.status}): ${errBody.slice(0, 200)}`);
  }

  const data = await res.json();
  const block = (data.content || []).find((b) => b.type === 'text');
  return block ? block.text.trim() : '';
}

function setStatus(index, kind, label) {
  const el = document.getElementById(`status-${index}`);
  if (!el) return;
  el.className = 'status-pill' + (kind ? ' ' + kind : '');
  el.textContent = label;
}

function setProgress(pct, label) {
  els.progressFill.style.width = pct + '%';
  els.progressLabel.textContent = label;
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

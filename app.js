// 奶蛙药理 · 主交互控制器（章节背诵挖空 + 配套刷题 + 26名解3D翻卡 + 17大题冲刺 + 模拟考 + 错题本）
import { MODULES, CHAPTERS, EXAM_QUESTIONS, ESSAY_QUESTIONS, TERMS_26 } from './data_chapters.js';
import { HOMEWORK_PART1 } from './data_homework_1.js';
import { HOMEWORK_PART2 } from './data_homework_2.js';
import { isNativeApp, syncStatusBar, haptic, registerBackButton, loadProgress, saveProgress } from './store.js';
import { icons } from './icons.js';

const ALL_MCQS = [...EXAM_QUESTIONS, ...HOMEWORK_PART1, ...HOMEWORK_PART2];
const MCQ_BY_ID = new Map(ALL_MCQS.map(q => [q.id, q]));
const INITIAL_WRONG_IDS = ALL_MCQS.filter(q => q.prevWrong).map(q => q.id);

const ALL_POINTS_COUNT = CHAPTERS.reduce((s, ch) => s + ch.points.length, 0);

const state = {
  tab: 'chapters',
  gradeFilter: 'all', // all | S | SA | B | C
  searchQuery: '',
  progress: loadProgress(INITIAL_WRONG_IDS),
  overlayCloser: null,
  lastBackAt: 0
};

function esc(s = '') {
  return String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

function renderCloze(text = '', masked = false) {
  const safe = esc(text);
  return safe.replace(/\{\{([\s\S]+?)\}\}/g, (_, inner) => {
    return `<span class="cloze-word ${masked ? 'hidden-cloze' : ''}" data-cloze="1">${inner}</span>`;
  });
}

function bindClozeClicks(root) {
  root.querySelectorAll('[data-cloze="1"]').forEach(el => {
    el.addEventListener('click', e => {
      e.stopPropagation();
      el.classList.toggle('hidden-cloze');
      haptic('light');
    });
  });
}

function toast(msg) {
  const box = document.getElementById('toastContainer');
  if (!box) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s';
    setTimeout(() => el.remove(), 260);
  }, 1900);
}

function persist() {
  saveProgress(state.progress);
  updateWrongBadge();
}

function updateWrongBadge() {
  const badge = document.getElementById('wrongBadge');
  if (!badge) return;
  const count = state.progress.wrongIds.filter(id => MCQ_BY_ID.has(id)).length;
  badge.hidden = count === 0;
  badge.textContent = count > 99 ? '99+' : String(count);
}

function applyTheme(dark) {
  state.progress.darkMode = Boolean(dark);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#0D1715' : '#F6FBF9');
  syncStatusBar(dark);
  persist();
}

function getChapterMcqs(chapterId) {
  return ALL_MCQS.filter(q => q.chapterId === chapterId);
}

function getChapterEssays(chapterId) {
  return ESSAY_QUESTIONS.filter(e => e.chapterId === chapterId);
}

function closeOverlay() {
  const root = document.getElementById('overlayRoot');
  if (root) root.innerHTML = '';
  state.overlayCloser = null;
  renderView();
}

function openOverlay(html, onMount) {
  const root = document.getElementById('overlayRoot');
  root.innerHTML = html;
  state.overlayCloser = closeOverlay;
  if (onMount) onMount(root);
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// ==========================================
// Tab 1: 章节背诵与配套刷题主页
// ==========================================
function renderChaptersTab() {
  const p = state.progress;
  const masteredPts = p.masteredPoints.length;
  const doneKeys = Object.keys(p.doneQuestions);
  const doneCount = doneKeys.length;
  const correctCount = doneKeys.filter(k => p.doneQuestions[k] === true).length;
  const acc = doneCount ? Math.round((correctCount / doneCount) * 100) : 0;
  const wrongCount = p.wrongIds.filter(id => MCQ_BY_ID.has(id)).length;

  const filters = [
    { id: 'all', label: '全部章节' },
    { id: 'S', label: '🔥 S级必背大题' },
    { id: 'SA', label: '⭐ S+A核心' },
    { id: 'B', label: '📘 B级单选' },
    { id: 'C', label: '📎 C级了解' }
  ];

  const q = state.searchQuery.trim().toLowerCase();

  const modulesHtml = MODULES.map(mod => {
    const chs = CHAPTERS.filter(ch => {
      if (ch.moduleId !== mod.id) return false;
      if (state.gradeFilter === 'S' && ch.grade !== 'S') return false;
      if (state.gradeFilter === 'SA' && ch.grade !== 'S' && ch.grade !== 'A') return false;
      if (state.gradeFilter === 'B' && ch.grade !== 'B') return false;
      if (state.gradeFilter === 'C' && ch.grade !== 'C') return false;
      if (q) {
        const hay = `${ch.code} ${ch.title} ${ch.tag} ${ch.points.map(pt => pt.title + ' ' + pt.content).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (!chs.length) return '';

    const chCards = chs.map(ch => {
      const chMcqs = getChapterMcqs(ch.id);
      const chEssays = getChapterEssays(ch.id);
      const ptsDone = ch.points.filter(pt => p.masteredPoints.includes(pt.id)).length;
      const mcqsDone = chMcqs.filter(m => p.doneQuestions[m.id] !== undefined).length;
      const totalPractice = chMcqs.length + chEssays.length;

      return `
        <div class="chapter-card">
          <div class="chapter-top">
            <div class="chapter-title-row">
              <span class="chapter-code">${esc(ch.code)}</span>
              <span class="chapter-title">${esc(ch.title)}</span>
            </div>
            <span class="grade-badge grade-${ch.grade}">${ch.grade}级</span>
          </div>
          <div class="chapter-sub">
            <span>📌 ${esc(ch.tag)}</span>
            <span>· 考点 ${ptsDone}/${ch.points.length}</span>
            <span>· 单选 ${mcqsDone}/${chMcqs.length}${chEssays.length ? ` · 问答 ${chEssays.length}` : ''}</span>
          </div>
          <div class="chapter-actions">
            <button class="btn btn-soft" data-study-ch="${ch.id}">📖 背本章知识点</button>
            <button class="btn ${totalPractice ? 'btn-primary' : 'btn-secondary'}" data-quiz-ch="${ch.id}" ${totalPractice ? '' : 'disabled'}>
              ✍️ 刷配套题 (${totalPractice})
            </button>
          </div>
        </div>
      `;
    }).join('');

    return `
      <section class="module-section">
        <div class="module-head">
          <div class="module-name">${esc(mod.name)}</div>
          <div class="module-weight">${esc(mod.weight)}</div>
        </div>
        <div class="chapter-list">${chCards}</div>
      </section>
    `;
  }).join('');

  return `
    <div class="top-bar">
      <div class="brand-row">
        <img src="./icons/icon-192.png" alt="奶蛙药理" class="brand-mini-icon" />
        <div>
          <div class="brand-title">奶蛙药理</div>
          <div class="brand-sub">南工大 2026 药理学 · 先背重点再刷题</div>
        </div>
      </div>
      <button class="btn-icon" id="quickThemeBtn" title="切换深浅主题">
        <span class="icon-slot">${p.darkMode ? icons.sun : icons.moon}</span>
      </button>
    </div>

    <div class="overview-card">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <div>
          <div style="font-size:13px;opacity:0.9;">学习总进度 · 24章讲义 + 272单选 + 17大题</div>
          <div style="font-size:18px;font-weight:800;margin-top:2px;">已背熟 ${masteredPts} / ${ALL_POINTS_COUNT} 个核心考点</div>
        </div>
        <span style="font-size:26px;">🐸</span>
      </div>
      <div class="overview-stats">
        <div class="ov-stat">
          <div class="ov-num">${doneCount}/${ALL_MCQS.length}</div>
          <div class="ov-lbl">已刷单选</div>
        </div>
        <div class="ov-stat">
          <div class="ov-num">${acc}%</div>
          <div class="ov-lbl">刷题正确率</div>
        </div>
        <div class="ov-stat">
          <div class="ov-num">${wrongCount}</div>
          <div class="ov-lbl">待消灭错题</div>
        </div>
      </div>
    </div>

    <div style="margin-bottom:12px;">
      <input
        id="chapterSearchInput"
        type="search"
        value="${esc(state.searchQuery)}"
        placeholder="🔍 搜药名/章节/考点（如：阿托品、氯丙嗪、青霉素）"
        style="width:100%;padding:11px 14px;border-radius:14px;border:1px solid var(--border-strong);background:var(--surface);font-size:14px;outline:none;"
      />
    </div>

    <div class="pill-row">
      ${filters.map(f => `<button class="filter-pill ${state.gradeFilter === f.id ? 'active' : ''}" data-grade="${f.id}">${f.label}</button>`).join('')}
    </div>

    ${modulesHtml || `<div class="empty-state"><div style="font-size:28px;margin-bottom:8px;">🔎</div><div style="font-weight:700;">没有匹配到相关章节或考点</div></div>`}
  `;
}

// ==========================================
// 全屏：章节知识点背诵（支持挖空遮罩 + 单个点开 + 打卡 + 一键去刷本章题）
// ==========================================
function openChapterStudy(chapterId) {
  const ch = CHAPTERS.find(c => c.id === chapterId);
  if (!ch) return;
  const chMcqs = getChapterMcqs(chapterId);
  const chEssays = getChapterEssays(chapterId);
  const totalPractice = chMcqs.length + chEssays.length;

  let masked = false;

  openOverlay(`
    <div class="fullscreen-page">
      <div class="fs-topbar">
        <button class="btn-icon" id="fsBackBtn"><span class="icon-slot">${icons.arrowLeft}</span></button>
        <div class="fs-title">${esc(ch.code)} · ${esc(ch.title)}</div>
        <button class="btn btn-soft" id="toggleMaskBtn" style="padding:8px 12px;font-size:12px;">🙈 挖空背诵</button>
      </div>

      <div class="fs-body" id="studyBody">
        <div class="fs-inner" id="studyInner"></div>
      </div>

      <div class="fs-footer">
        <div class="fs-footer-inner" style="display:flex;gap:10px;">
          <button class="btn btn-secondary" id="markAllChapterBtn" style="flex:0 0 auto;">全部背熟</button>
          <button class="btn btn-primary" id="goChapterQuizBtn" style="flex:1;" ${totalPractice ? '' : 'disabled'}>
            ${totalPractice ? `本章背完了 → 立即刷配套题 (${totalPractice}题)` : '本章暂无配套习题'}
          </button>
        </div>
      </div>
    </div>
  `, root => {
    const maskBtn = root.querySelector('#toggleMaskBtn');
    const inner = root.querySelector('#studyInner');

    const renderContent = () => {
      const masteredSet = new Set(state.progress.masteredPoints);
      const donePts = ch.points.filter(pt => masteredSet.has(pt.id)).length;
      const pct = ch.points.length ? Math.round((donePts / ch.points.length) * 100) : 0;

      maskBtn.className = `btn ${masked ? 'btn-primary' : 'btn-soft'}`;
      maskBtn.textContent = masked ? '👁 显示全部' : '🙈 挖空背诵';

      const pointsHtml = ch.points.map((pt, idx) => {
        const isDone = masteredSet.has(pt.id);
        return `
          <div class="point-card ${isDone ? 'mastered' : ''}">
            <div class="point-head">
              <div class="point-title">${idx + 1}. ${esc(pt.title)}</div>
              <button class="btn ${isDone ? 'btn-primary' : 'btn-secondary'}" style="padding:6px 11px;font-size:12px;" data-toggle-pt="${pt.id}">
                ${isDone ? '✓ 已背熟' : '标记背熟'}
              </button>
            </div>
            <div class="point-body">${renderCloze(pt.content, masked)}</div>
          </div>
        `;
      }).join('');

      inner.innerHTML = `
        <div style="display:flex;align-items:center;gap:10px;padding:4px 2px;">
          <span class="grade-badge grade-${ch.grade}">${ch.grade}级重点</span>
          <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
          <span style="font-size:12px;font-weight:700;color:var(--text-secondary);">${donePts}/${ch.points.length}</span>
        </div>
        ${masked ? `<div style="font-size:12px;color:var(--primary);background:var(--primary-soft);padding:8px 12px;border-radius:10px;">💡 挖空模式已开启：点击任意遮罩块可单独核对答案！</div>` : ''}
        ${pointsHtml}
      `;

      bindClozeClicks(inner);
      inner.querySelectorAll('[data-toggle-pt]').forEach(btn => {
        btn.onclick = () => {
          const id = btn.dataset.togglePt;
          const idx = state.progress.masteredPoints.indexOf(id);
          if (idx >= 0) state.progress.masteredPoints.splice(idx, 1);
          else {
            state.progress.masteredPoints.push(id);
            haptic('success');
          }
          persist();
          renderContent();
        };
      });
    };

    root.querySelector('#fsBackBtn').onclick = closeOverlay;
    maskBtn.onclick = () => {
      masked = !masked;
      haptic('light');
      renderContent();
    };
    root.querySelector('#markAllChapterBtn').onclick = () => {
      ch.points.forEach(pt => {
        if (!state.progress.masteredPoints.includes(pt.id)) {
          state.progress.masteredPoints.push(pt.id);
        }
      });
      persist();
      haptic('success');
      toast('本章知识点已全部打卡背熟！');
      renderContent();
    };
    const quizBtn = root.querySelector('#goChapterQuizBtn');
    if (quizBtn && totalPractice) {
      quizBtn.onclick = () => startChapterQuiz(chapterId);
    }

    renderContent();
  });
}

// ==========================================
// 全屏：配套刷题 / 真题 / 模拟考 / 错题重刷引擎
// ==========================================
function startChapterQuiz(chapterId) {
  const ch = CHAPTERS.find(c => c.id === chapterId);
  if (!ch) return;
  const mcqs = getChapterMcqs(chapterId);
  const essays = getChapterEssays(chapterId);
  if (!mcqs.length && !essays.length) {
    toast('本章暂无配套习题');
    return;
  }
  startQuizSession({
    title: `${ch.code} · 配套刷题`,
    mcqs,
    essays,
    isWrongReview: false,
    isMockExam: false
  });
}

function startQuizSession({ title, mcqs = [], essays = [], isWrongReview = false, isMockExam = false }) {
  const items = [
    ...mcqs.map(q => ({ kind: 'mcq', data: q })),
    ...essays.map(e => ({ kind: 'essay', data: e }))
  ];
  if (!items.length) {
    toast('当前没有可刷的题目');
    return;
  }

  let index = 0;
  let finished = false;
  const records = new Map();
  const sessionWrongMcqs = [];

  openOverlay(`
    <div class="fullscreen-page">
      <div class="fs-topbar">
        <button class="btn-icon" id="fsBackBtn"><span class="icon-slot">${icons.arrowLeft}</span></button>
        <div class="fs-title" id="quizTopTitle">${esc(title)}</div>
        <span id="quizCounter" style="font-size:12px;font-weight:800;color:var(--primary);">1/${items.length}</span>
      </div>

      <div id="quizProgressWrap" style="padding:8px 14px 0;max-width:720px;width:100%;margin:0 auto;">
        <div class="progress-track"><div class="progress-fill" id="quizProgressFill" style="width:0%"></div></div>
      </div>

      <div class="fs-body" id="quizBody">
        <div class="fs-inner" id="quizInner"></div>
      </div>

      <div class="fs-footer" id="quizFooter">
        <div class="fs-footer-inner" style="display:flex;gap:10px;">
          <button class="btn btn-secondary" id="prevQBtn" style="flex:0 0 92px;">上一题</button>
          <button class="btn btn-primary" id="nextQBtn" style="flex:1;">下一题 →</button>
        </div>
      </div>
    </div>
  `, root => {
    const topTitle = root.querySelector('#quizTopTitle');
    const counter = root.querySelector('#quizCounter');
    const progressWrap = root.querySelector('#quizProgressWrap');
    const progressFill = root.querySelector('#quizProgressFill');
    const bodyEl = root.querySelector('#quizBody');
    const inner = root.querySelector('#quizInner');
    const footerEl = root.querySelector('#quizFooter');
    const prevBtn = root.querySelector('#prevQBtn');
    const nextBtn = root.querySelector('#nextQBtn');

    root.querySelector('#fsBackBtn').onclick = closeOverlay;

    const renderQuestion = (scrollTop = false) => {
      if (finished) {
        const mcqCount = mcqs.length;
        let mcqRight = 0;
        items.forEach((it, idx) => {
          if (it.kind === 'mcq' && records.get(idx)?.correct) mcqRight++;
        });
        const acc = mcqCount ? Math.round((mcqRight / mcqCount) * 100) : 100;

        topTitle.textContent = `${title} · 结算`;
        counter.textContent = '';
        progressWrap.style.display = 'none';
        footerEl.style.display = 'none';

        inner.innerHTML = `
          <div class="card" style="text-align:center;padding:28px 20px;">
            <div style="font-size:46px;margin-bottom:8px;">${acc >= 80 ? '🎉' : '💪'}</div>
            <div style="font-size:21px;font-weight:800;">${isMockExam ? `本次模拟得分：${mcqRight} / ${mcqCount}` : '本轮刷题完成！'}</div>
            <div style="font-size:14px;color:var(--text-secondary);margin-top:6px;">
              ${mcqCount ? `单选正确 ${mcqRight}/${mcqCount}（正确率 ${acc}%）` : ''}
              ${essays.length ? `${mcqCount ? ' · ' : ''}大题自测 ${essays.length} 道` : ''}
            </div>
            ${sessionWrongMcqs.length ? `<div style="margin-top:12px;font-size:13px;color:var(--rose);background:var(--rose-soft);padding:10px 12px;border-radius:12px;">有 ${sessionWrongMcqs.length} 道错题已自动收进「错题本」，随时可专项消灭！</div>` : `<div style="margin-top:12px;font-size:13px;color:var(--emerald);background:var(--emerald-soft);padding:10px 12px;border-radius:12px;">太稳了！本轮单选零失误！</div>`}

            <div style="display:flex;flex-direction:column;gap:10px;margin-top:20px;">
              ${sessionWrongMcqs.length ? `<button class="btn btn-danger" id="retryWrongBtn">🔥 立刻重刷本轮 ${sessionWrongMcqs.length} 道错题</button>` : ''}
              <button class="btn btn-primary" id="backHomeBtn">返回主页</button>
            </div>
          </div>
        `;
        inner.querySelector('#backHomeBtn').onclick = closeOverlay;
        const retryBtn = inner.querySelector('#retryWrongBtn');
        if (retryBtn) {
          retryBtn.onclick = () => startQuizSession({
            title: `${title} · 错题复刷`,
            mcqs: [...sessionWrongMcqs],
            essays: [],
            isWrongReview: true
          });
        }
        return;
      }

      const item = items[index];
      const rec = records.get(index) || {};
      const pct = Math.round(((index + 1) / items.length) * 100);

      counter.textContent = `${index + 1}/${items.length}`;
      progressFill.style.width = `${pct}%`;
      prevBtn.disabled = index === 0;
      nextBtn.textContent = index === items.length - 1 ? '完成并查看结算' : '下一题 →';

      if (item.kind === 'mcq') {
        const q = item.data;
        const answered = Boolean(rec.picked);
        const isWrongFlag = q.prevWrong || state.progress.wrongIds.includes(q.id);

        const optsHtml = q.opts.map(opt => {
          const letter = opt.trim().charAt(0).toUpperCase();
          let cls = 'opt-btn';
          if (answered) {
            if (letter === q.ans) cls += ' correct';
            else if (letter === rec.picked && rec.picked !== q.ans) cls += ' wrong';
          }
          return `<button class="${cls}" data-pick="${letter}" ${answered ? 'disabled' : ''}>${esc(opt)}</button>`;
        }).join('');

        inner.innerHTML = `
          <div class="quiz-card">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
              <span class="quiz-source ${isWrongFlag ? 'wrong-flag' : ''}">${esc(q.source || '药理单选')}</span>
              <span style="font-size:12px;color:var(--text-muted);font-weight:700;">单选题 ${index + 1}/${items.length}</span>
            </div>
            <div class="quiz-question">${esc(q.q)}</div>
            <div class="opt-list">${optsHtml}</div>
            ${answered ? `
              <div class="exp-box">
                <div style="font-weight:800;color:${rec.correct ? 'var(--emerald)' : 'var(--rose)'};margin-bottom:4px;">
                  ${rec.correct ? '✓ 回答正确！' : `✗ 回答错误，正确答案是 ${q.ans}`}
                </div>
                <div>${esc(q.exp || `正确答案：${q.ans}`)}</div>
              </div>
            ` : ''}
          </div>
        `;

        inner.querySelectorAll('[data-pick]').forEach(btn => {
          btn.onclick = () => {
            const picked = btn.dataset.pick;
            const correct = picked === q.ans;
            records.set(index, { picked, correct });
            state.progress.doneQuestions[q.id] = correct;

            if (!correct) {
              if (!state.progress.wrongIds.includes(q.id)) state.progress.wrongIds.unshift(q.id);
              if (!sessionWrongMcqs.some(x => x.id === q.id)) sessionWrongMcqs.push(q);
              haptic('warning');
            } else {
              if (isWrongReview) {
                const wi = state.progress.wrongIds.indexOf(q.id);
                if (wi >= 0) state.progress.wrongIds.splice(wi, 1);
              }
              haptic('success');
            }
            persist();
            renderQuestion(false);
          };
        });
      } else {
        const e = item.data;
        const revealed = Boolean(rec.revealed);
        const isMastered = state.progress.masteredEssays.includes(e.id);

        inner.innerHTML = `
          <div class="quiz-card">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;">
              <span class="grade-badge grade-${e.grade}">${e.grade}级必背问答</span>
              <span style="font-size:12px;color:var(--text-muted);font-weight:700;">大题自测 ${index + 1}/${items.length}</span>
            </div>
            <div class="quiz-question">${esc(e.title)}</div>

            ${!revealed ? `
              <div style="text-align:center;padding:24px 12px;background:var(--surface-subtle);border-radius:16px;">
                <div style="font-size:13px;color:var(--text-secondary);margin-bottom:12px;">先在脑海里默背一遍得分要点，再点击核对标准模板</div>
                <button class="btn btn-primary" id="revealEssayBtn">👁 查看标准背诵模板</button>
              </div>
            ` : `
              <div class="exp-box" style="margin-top:0;">
                <div style="font-weight:800;color:var(--primary);margin-bottom:6px;">标准背诵模板（高亮为必写得分词）：</div>
                <div style="line-height:1.85;">${renderCloze(e.answer, false)}</div>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px;">
                <button class="btn ${!isMastered ? 'btn-danger' : 'btn-secondary'}" id="essayNotYetBtn">😅 还没背熟</button>
                <button class="btn ${isMastered ? 'btn-primary' : 'btn-soft'}" id="essayMasteredBtn">✓ 已背熟打卡</button>
              </div>
            `}
          </div>
        `;

        const revealBtn = inner.querySelector('#revealEssayBtn');
        if (revealBtn) {
          revealBtn.onclick = () => {
            records.set(index, { ...rec, revealed: true });
            haptic('light');
            renderQuestion(false);
          };
        }
        const essayNotBtn = inner.querySelector('#essayNotYetBtn');
        if (essayNotBtn) {
          essayNotBtn.onclick = () => {
            const idx = state.progress.masteredEssays.indexOf(e.id);
            if (idx >= 0) state.progress.masteredEssays.splice(idx, 1);
            persist();
            toast('已标记待加强，考前大题冲刺里可反复背');
            renderQuestion(false);
          };
        }
        const essayOkBtn = inner.querySelector('#essayMasteredBtn');
        if (essayOkBtn) {
          essayOkBtn.onclick = () => {
            if (!state.progress.masteredEssays.includes(e.id)) state.progress.masteredEssays.push(e.id);
            persist();
            haptic('success');
            toast('已打卡背熟！');
            renderQuestion(false);
          };
        }
      }

      if (scrollTop) bodyEl.scrollTop = 0;
    };

    prevBtn.onclick = () => {
      if (index > 0) {
        index--;
        renderQuestion(true);
      }
    };

    nextBtn.onclick = () => {
      if (index < items.length - 1) {
        index++;
        renderQuestion(true);
      } else {
        finished = true;
        renderQuestion(true);
      }
    };

    renderQuestion(true);
  });
}

// ==========================================
// Tab 2: 考前冲刺（26名解3D翻卡 + 17大题模板 + 50题模拟考 + 62真题）
// ==========================================
function renderSprintTab() {
  const p = state.progress;
  const termDone = p.masteredTerms.length;
  const essayDone = p.masteredEssays.length;
  const examDone = EXAM_QUESTIONS.filter(q => p.doneQuestions[q.id] !== undefined).length;

  return `
    <div class="top-bar">
      <div>
        <div class="brand-title">考前冲刺</div>
        <div class="brand-sub">精准对应期末四大题型：名解 · 简答论述 · 真题 · 模拟考</div>
      </div>
    </div>

    <div class="sprint-grid">
      <div class="sprint-card" id="openTermsBtn">
        <div style="display:flex;align-items:center;gap:14px;">
          <div class="sprint-icon" style="background:var(--primary-soft);">🃏</div>
          <div>
            <div style="font-size:16px;font-weight:800;">26 个必背名词解释 · 3D 翻卡</div>
            <div style="font-size:12px;color:var(--text-secondary);margin-top:2px;">药效学/药动学/外周中枢/抗菌药全覆盖 · 已背熟 ${termDone}/${TERMS_26.length}</div>
          </div>
        </div>
        <span style="font-weight:800;color:var(--primary);">去背 →</span>
      </div>

      <div class="sprint-card" id="openEssaysBtn">
        <div style="display:flex;align-items:center;gap:14px;">
          <div class="sprint-icon" style="background:var(--grade-s-bg);">🔥</div>
          <div>
            <div style="font-size:16px;font-weight:800;">17 道 S/A 级必背大题模板</div>
            <div style="font-size:12px;color:var(--text-secondary);margin-top:2px;">含 15 分心血管压轴病例 · 支持挖空背诵 · 已掌握 ${essayDone}/${ESSAY_QUESTIONS.length}</div>
          </div>
        </div>
        <span style="font-weight:800;color:var(--grade-s);">去背 →</span>
      </div>

      <div class="sprint-card" id="startMockExamBtn">
        <div style="display:flex;align-items:center;gap:14px;">
          <div class="sprint-icon" style="background:var(--amber-soft);">📝</div>
          <div>
            <div style="font-size:16px;font-weight:800;">50 题全真期末单选模拟考</div>
            <div style="font-size:12px;color:var(--text-secondary);margin-top:2px;">从 272 道真题+学习通作业中随机抽 50 题（每题 1 分，满分 50）</div>
          </div>
        </div>
        <span style="font-weight:800;color:var(--grade-a);">开考 →</span>
      </div>

      <div class="sprint-card" id="startRealExamBtn">
        <div style="display:flex;align-items:center;gap:14px;">
          <div class="sprint-icon" style="background:var(--grade-b-bg);">🎯</div>
          <div>
            <div style="font-size:16px;font-weight:800;">20-22 年两套 A 卷真题原题</div>
            <div style="font-size:12px;color:var(--text-secondary);margin-top:2px;">62 道期末真题单选 + B 型题（含高频原题复现）· 已刷 ${examDone}/${EXAM_QUESTIONS.length}</div>
          </div>
        </div>
        <span style="font-weight:800;color:var(--grade-b);">开刷 →</span>
      </div>
    </div>

    <div class="card" style="margin-top:16px;">
      <div style="font-size:15px;font-weight:800;margin-bottom:8px;">📌 期末分值权重速览</div>
      <div style="font-size:13px;color:var(--text-secondary);line-height:1.85;">
        • <b>第九篇 抗菌药（30%）</b>：S级重中之重，单选 + 简答必考机制、耐药、不良反应、SMZ+TMP。<br/>
        • <b>第四篇 心血管与利尿药（20%）</b>：大题集中区（降压分类、心绞痛联用、利尿药机制、15分病例）。<br/>
        • <b>第三篇 中枢神经（20%）</b>：氯丙嗪内分泌与锥体外系、吗啡 vs 阿司匹林对比。<br/>
        • <b>第一/二/五篇（各 10%）</b>：名解高发区（总论）、毛果/阿托品/有机磷、糖皮质激素四大抗。
      </div>
    </div>
  `;
}

// ==========================================
// 全屏：26 个必背名词解释 3D 翻卡
// ==========================================
function openTermsFlashcards() {
  const cats = ['全部', '药效学', '药动学', '外周与中枢', '抗菌药物'];
  let activeCat = '全部';
  let idx = 0;
  let flipped = false;

  const getList = () => activeCat === '全部' ? TERMS_26 : TERMS_26.filter(t => t.cat === activeCat);

  openOverlay(`
    <div class="fullscreen-page">
      <div class="fs-topbar">
        <button class="btn-icon" id="fsBackBtn"><span class="icon-slot">${icons.arrowLeft}</span></button>
        <div class="fs-title">26 必背名解 · 3D 翻卡</div>
        <span id="termDoneCounter" style="font-size:12px;font-weight:800;color:var(--primary);">已背 0/26</span>
      </div>

      <div class="fs-body">
        <div class="fs-inner" id="termInner"></div>
      </div>

      <div class="fs-footer">
        <div class="fs-footer-inner" style="display:flex;gap:10px;">
          <button class="btn btn-secondary" id="prevTermBtn" style="flex:1;">← 上一个</button>
          <button class="btn btn-primary" id="nextTermBtn" style="flex:1;">下一个 →</button>
        </div>
      </div>
    </div>
  `, root => {
    const doneEl = root.querySelector('#termDoneCounter');
    const inner = root.querySelector('#termInner');

    const renderCard = () => {
      const list = getList();
      if (idx >= list.length) idx = 0;
      const cur = list[idx];
      const mastered = state.progress.masteredTerms.includes(cur.id);
      doneEl.textContent = `已背 ${state.progress.masteredTerms.length}/26`;

      inner.innerHTML = `
        <div class="pill-row" style="margin-bottom:4px;">
          ${cats.map(c => `<button class="filter-pill ${activeCat === c ? 'active' : ''}" data-tcat="${c}">${c}</button>`).join('')}
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;font-size:12px;color:var(--text-muted);font-weight:700;">
          <span>分类：${esc(cur.cat)}</span>
          <span>第 ${idx + 1} / ${list.length} 张 · 点击卡片翻转</span>
        </div>

        <div class="fc-stage" id="fcStage">
          <div class="fc-card-3d ${flipped ? 'flipped' : ''}">
            <div class="fc-face">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <span class="grade-badge grade-A">${esc(cur.cat)}</span>
                ${mastered ? `<span class="grade-badge" style="background:var(--emerald-soft);color:var(--emerald);">✓ 已背熟</span>` : ''}
              </div>
              <div class="fc-term-big">${esc(cur.term)}</div>
              <div style="text-align:center;font-size:12px;color:var(--text-muted);">👆 先自己口述定义，点击翻转核对标准答案</div>
            </div>
            <div class="fc-face fc-face-back">
              <div style="font-size:14px;font-weight:800;color:var(--primary);margin-bottom:12px;">${esc(cur.term)}</div>
              <div style="font-size:16px;line-height:1.85;margin:auto 0;">${renderCloze(cur.def, false)}</div>
              <div style="text-align:center;font-size:12px;color:var(--text-muted);margin-top:12px;">点击翻回正面</div>
            </div>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:6px;">
          <button class="btn ${mastered ? 'btn-primary' : 'btn-soft'}" id="toggleTermMasterBtn">
            ${mastered ? '✓ 已背熟（点击取消）' : '✓ 标记为已背熟'}
          </button>
          <button class="btn btn-secondary" id="shuffleTermBtn">🔀 随机抽一张</button>
        </div>
      `;

      inner.querySelector('#fcStage').onclick = () => {
        flipped = !flipped;
        haptic('light');
        inner.querySelector('.fc-card-3d').classList.toggle('flipped', flipped);
      };

      inner.querySelectorAll('[data-tcat]').forEach(btn => {
        btn.onclick = () => {
          activeCat = btn.dataset.tcat;
          idx = 0;
          flipped = false;
          renderCard();
        };
      });

      inner.querySelector('#toggleTermMasterBtn').onclick = () => {
        const i = state.progress.masteredTerms.indexOf(cur.id);
        if (i >= 0) state.progress.masteredTerms.splice(i, 1);
        else {
          state.progress.masteredTerms.push(cur.id);
          haptic('success');
        }
        persist();
        renderCard();
      };

      inner.querySelector('#shuffleTermBtn').onclick = () => {
        if (list.length > 1) {
          let next = idx;
          while (next === idx) next = Math.floor(Math.random() * list.length);
          idx = next;
          flipped = false;
          renderCard();
        }
      };
    };

    root.querySelector('#fsBackBtn').onclick = closeOverlay;
    root.querySelector('#prevTermBtn').onclick = () => {
      const list = getList();
      idx = (idx - 1 + list.length) % list.length;
      flipped = false;
      renderCard();
    };
    root.querySelector('#nextTermBtn').onclick = () => {
      const list = getList();
      idx = (idx + 1) % list.length;
      flipped = false;
      renderCard();
    };

    renderCard();
  });
}

// ==========================================
// 全屏：17 道 S/A 级必背大题冲刺（挖空背诵 + 打卡）
// ==========================================
function openEssaysSprint() {
  let masked = true;

  openOverlay(`
    <div class="fullscreen-page">
      <div class="fs-topbar">
        <button class="btn-icon" id="fsBackBtn"><span class="icon-slot">${icons.arrowLeft}</span></button>
        <div class="fs-title" id="esTopTitle">17 道 S/A 级必背大题</div>
        <button class="btn btn-primary" id="toggleEsMask" style="padding:8px 11px;font-size:12px;">👁 显示全部</button>
      </div>

      <div class="fs-body">
        <div class="fs-inner" id="esInner"></div>
      </div>
    </div>
  `, root => {
    const titleEl = root.querySelector('#esTopTitle');
    const maskBtn = root.querySelector('#toggleEsMask');
    const inner = root.querySelector('#esInner');

    const renderList = () => {
      const masteredSet = new Set(state.progress.masteredEssays);
      titleEl.textContent = `17 道 S/A 级必背大题 (${masteredSet.size}/${ESSAY_QUESTIONS.length})`;
      maskBtn.className = `btn ${masked ? 'btn-primary' : 'btn-soft'}`;
      maskBtn.textContent = masked ? '👁 显示全部' : '🙈 挖空背诵';

      const cardsHtml = ESSAY_QUESTIONS.map(e => {
        const done = masteredSet.has(e.id);
        return `
          <div class="point-card ${done ? 'mastered' : ''}">
            <div class="point-head">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span class="grade-badge grade-${e.grade}">${e.grade}级</span>
                <span style="font-size:11px;color:var(--text-muted);font-weight:700;">${esc(e.group)}</span>
              </div>
              <button class="btn ${done ? 'btn-primary' : 'btn-secondary'}" style="padding:5px 10px;font-size:12px;" data-toggle-es="${e.id}">
                ${done ? '✓ 已背熟' : '打卡'}
              </button>
            </div>
            <div style="font-size:15px;font-weight:800;margin-bottom:8px;">${esc(e.title)}</div>
            <div class="point-body">${renderCloze(e.answer, masked)}</div>
          </div>
        `;
      }).join('');

      inner.innerHTML = `
        ${masked ? `<div style="font-size:12px;color:var(--primary);background:var(--primary-soft);padding:8px 12px;border-radius:10px;">💡 默认开启挖空背诵：点击任意遮罩块核对必写关键词！</div>` : ''}
        ${cardsHtml}
      `;
      bindClozeClicks(inner);
      inner.querySelectorAll('[data-toggle-es]').forEach(btn => {
        btn.onclick = () => {
          const id = btn.dataset.toggleEs;
          const i = state.progress.masteredEssays.indexOf(id);
          if (i >= 0) state.progress.masteredEssays.splice(i, 1);
          else {
            state.progress.masteredEssays.push(id);
            haptic('success');
          }
          persist();
          renderList();
        };
      });
    };

    root.querySelector('#fsBackBtn').onclick = closeOverlay;
    maskBtn.onclick = () => {
      masked = !masked;
      haptic('light');
      renderList();
    };
    renderList();
  });
}

// ==========================================
// Tab 3: 错题本（默认收录学习通 4 道曾错题 + 刷错自动入库，重刷答对自动移出）
// ==========================================
function renderWrongTab() {
  const wrongMcqs = state.progress.wrongIds.map(id => MCQ_BY_ID.get(id)).filter(Boolean);

  if (!wrongMcqs.length) {
    return `
      <div class="top-bar">
        <div>
          <div class="brand-title">错题本</div>
          <div class="brand-sub">刷错自动入库 · 重刷答对自动消灭</div>
        </div>
      </div>
      <div class="empty-state">
        <div style="font-size:42px;margin-bottom:10px;">🎉</div>
        <div style="font-size:17px;font-weight:800;">错题本已全部清空！</div>
        <div style="font-size:13px;color:var(--text-secondary);margin-top:6px;">继续去刷章节配套题或 50 题模拟考保持手感吧~</div>
      </div>
    `;
  }

  const listHtml = wrongMcqs.map((q, i) => `
    <div class="chapter-card">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
        <span class="quiz-source wrong-flag" style="margin-bottom:0;">${esc(q.source)}</span>
        <button class="btn btn-secondary" style="padding:4px 10px;font-size:11px;" data-remove-wrong="${q.id}">移出</button>
      </div>
      <div style="font-size:15px;font-weight:700;line-height:1.55;margin-bottom:6px;">${i + 1}. ${esc(q.q)}</div>
      <div style="font-size:13px;color:var(--primary);font-weight:700;">答案：${esc(q.ans)} · ${esc(q.opts.find(o => o.trim().startsWith(q.ans)) || '')}</div>
      ${q.exp ? `<div style="font-size:12px;color:var(--text-secondary);margin-top:4px;line-height:1.6;">${esc(q.exp)}</div>` : ''}
    </div>
  `).join('');

  return `
    <div class="top-bar">
      <div>
        <div class="brand-title">错题本 (${wrongMcqs.length})</div>
        <div class="brand-sub">已预置学习通 4 道曾错题 · 重刷答对自动移出</div>
      </div>
    </div>

    <div style="margin-bottom:14px;">
      <button class="btn btn-primary" id="startWrongQuizBtn" style="width:100%;padding:13px;font-size:15px;">
        🔥 开始专项消灭这 ${wrongMcqs.length} 道错题
      </button>
    </div>

    <div class="chapter-list">${listHtml}</div>
  `;
}

// ==========================================
// Tab 4: 我的（深色护眼、进度备份导入、重置进度）
// ==========================================
function renderMineTab() {
  const p = state.progress;
  const doneCount = Object.keys(p.doneQuestions).length;

  return `
    <div class="top-bar">
      <div>
        <div class="brand-title">我的</div>
        <div class="brand-sub">奶蛙药理 · 100% 离线本地存储</div>
      </div>
    </div>

    <div class="card" style="margin-bottom:14px;">
      <div style="display:flex;align-items:center;gap:12px;">
        <img src="./icons/icon-192.png" alt="奶蛙药理" style="width:52px;height:52px;border-radius:14px;" />
        <div>
          <div style="font-size:17px;font-weight:800;">奶蛙药理 v1.1</div>
          <div style="font-size:12px;color:var(--text-secondary);">内置南工大药理学完整重点讲义 + 62真题 + 210学习通作业</div>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:14px;text-align:center;">
        <div style="background:var(--surface-subtle);border-radius:12px;padding:10px 6px;">
          <div style="font-size:18px;font-weight:800;color:var(--primary);">${p.masteredPoints.length}/${ALL_POINTS_COUNT}</div>
          <div style="font-size:11px;color:var(--text-muted);">背熟考点</div>
        </div>
        <div style="background:var(--surface-subtle);border-radius:12px;padding:10px 6px;">
          <div style="font-size:18px;font-weight:800;color:var(--primary);">${p.masteredTerms.length}/${TERMS_26.length}</div>
          <div style="font-size:11px;color:var(--text-muted);">背熟名解</div>
        </div>
        <div style="background:var(--surface-subtle);border-radius:12px;padding:10px 6px;">
          <div style="font-size:18px;font-weight:800;color:var(--primary);">${doneCount}/${ALL_MCQS.length}</div>
          <div style="font-size:11px;color:var(--text-muted);">已刷单选</div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="setting-item">
        <div>
          <div style="font-weight:700;">深色护眼模式</div>
          <div style="font-size:12px;color:var(--text-muted);">晚上在宿舍背书更护眼</div>
        </div>
        <button class="switch ${p.darkMode ? 'on' : ''}" id="darkModeSwitch" aria-label="切换深色模式"></button>
      </div>

      <div class="setting-item">
        <div>
          <div style="font-weight:700;">导出学习进度备份</div>
          <div style="font-size:12px;color:var(--text-muted);">保存为 JSON 文件，换手机不丢进度</div>
        </div>
        <button class="btn btn-soft" id="exportBackupBtn">导出</button>
      </div>

      <div class="setting-item">
        <div>
          <div style="font-weight:700;">恢复进度备份</div>
          <div style="font-size:12px;color:var(--text-muted);">导入之前导出的 JSON 备份文件</div>
        </div>
        <label class="btn btn-secondary" style="cursor:pointer;">
          导入
          <input type="file" id="importBackupInput" accept="application/json,.json" hidden />
        </label>
      </div>

      <div class="setting-item">
        <div>
          <div style="font-weight:700;color:var(--rose);">清空所有刷题与背诵记录</div>
          <div style="font-size:12px;color:var(--text-muted);">重置为初始状态（保留 4 道学习通曾错题）</div>
        </div>
        <button class="btn btn-danger" id="resetProgressBtn">重置</button>
      </div>
    </div>
  `;
}

// ==========================================
// 视图渲染与事件绑定
// ==========================================
function renderView() {
  const container = document.getElementById('viewContainer');
  if (!container) return;

  document.querySelectorAll('.bottom-nav-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === state.tab);
  });

  if (state.tab === 'chapters') {
    container.innerHTML = renderChaptersTab();
    const themeBtn = container.querySelector('#quickThemeBtn');
    if (themeBtn) themeBtn.onclick = () => { applyTheme(!state.progress.darkMode); renderView(); };

    const searchInput = container.querySelector('#chapterSearchInput');
    if (searchInput) {
      searchInput.oninput = e => {
        state.searchQuery = e.target.value;
        const pos = e.target.selectionStart;
        renderView();
        const nextInput = document.getElementById('chapterSearchInput');
        if (nextInput) {
          nextInput.focus();
          nextInput.setSelectionRange(pos, pos);
        }
      };
    }

    container.querySelectorAll('[data-grade]').forEach(btn => {
      btn.onclick = () => {
        state.gradeFilter = btn.dataset.grade;
        haptic('light');
        renderView();
      };
    });

    container.querySelectorAll('[data-study-ch]').forEach(btn => {
      btn.onclick = () => {
        haptic('light');
        openChapterStudy(btn.dataset.studyCh);
      };
    });

    container.querySelectorAll('[data-quiz-ch]').forEach(btn => {
      btn.onclick = () => {
        haptic('light');
        startChapterQuiz(btn.dataset.quizCh);
      };
    });
  } else if (state.tab === 'sprint') {
    container.innerHTML = renderSprintTab();
    container.querySelector('#openTermsBtn').onclick = () => { haptic('light'); openTermsFlashcards(); };
    container.querySelector('#openEssaysBtn').onclick = () => { haptic('light'); openEssaysSprint(); };
    container.querySelector('#startMockExamBtn').onclick = () => {
      haptic('light');
      const sampled = shuffle(ALL_MCQS).slice(0, 50);
      startQuizSession({ title: '50 题全真期末模拟考', mcqs: sampled, essays: [], isMockExam: true });
    };
    container.querySelector('#startRealExamBtn').onclick = () => {
      haptic('light');
      startQuizSession({ title: '20-22 年两套 A 卷真题（62题）', mcqs: [...EXAM_QUESTIONS], essays: [] });
    };
  } else if (state.tab === 'wrong') {
    container.innerHTML = renderWrongTab();
    const startBtn = container.querySelector('#startWrongQuizBtn');
    if (startBtn) {
      startBtn.onclick = () => {
        const list = state.progress.wrongIds.map(id => MCQ_BY_ID.get(id)).filter(Boolean);
        startQuizSession({ title: '错题本专项消灭', mcqs: list, essays: [], isWrongReview: true });
      };
    }
    container.querySelectorAll('[data-remove-wrong]').forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.removeWrong;
        const i = state.progress.wrongIds.indexOf(id);
        if (i >= 0) state.progress.wrongIds.splice(i, 1);
        persist();
        toast('已移出错题本');
        renderView();
      };
    });
  } else if (state.tab === 'mine') {
    container.innerHTML = renderMineTab();
    container.querySelector('#darkModeSwitch').onclick = () => {
      applyTheme(!state.progress.darkMode);
      haptic('light');
      renderView();
    };
    container.querySelector('#exportBackupBtn').onclick = () => {
      const blob = new Blob([JSON.stringify(state.progress, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `奶蛙药理进度备份_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      toast('进度备份已导出');
    };
    container.querySelector('#importBackupInput').onchange = async e => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        state.progress = {
          masteredPoints: parsed.masteredPoints || [],
          masteredTerms: parsed.masteredTerms || [],
          masteredEssays: parsed.masteredEssays || [],
          doneQuestions: parsed.doneQuestions || {},
          wrongIds: Array.isArray(parsed.wrongIds) ? parsed.wrongIds : [...INITIAL_WRONG_IDS],
          darkMode: Boolean(parsed.darkMode)
        };
        applyTheme(state.progress.darkMode);
        toast('学习进度已恢复！');
        renderView();
      } catch {
        toast('备份文件格式不正确');
      }
    };
    container.querySelector('#resetProgressBtn').onclick = () => {
      if (!confirm('确定清空所有背诵和刷题进度吗？（将恢复为初始状态）')) return;
      state.progress = {
        masteredPoints: [],
        masteredTerms: [],
        masteredEssays: [],
        doneQuestions: {},
        wrongIds: [...INITIAL_WRONG_IDS],
        darkMode: state.progress.darkMode
      };
      persist();
      toast('进度已重置');
      renderView();
    };
  }
}

function hydrateStaticIcons() {
  document.querySelectorAll('.icon-slot[data-icon]').forEach(slot => {
    const name = slot.dataset.icon;
    if (icons[name]) slot.innerHTML = icons[name];
  });
}

function initSplash() {
  const splash = document.getElementById('splashScreen');
  if (!splash) return;
  const dismiss = () => {
    if (splash.classList.contains('hide')) return;
    splash.classList.add('hide');
    setTimeout(() => splash.remove(), 450);
  };
  splash.addEventListener('click', dismiss);
  setTimeout(dismiss, 1150);
}

function bootstrap() {
  hydrateStaticIcons();
  applyTheme(state.progress.darkMode);
  updateWrongBadge();

  document.querySelectorAll('.bottom-nav-item').forEach(btn => {
    btn.addEventListener('click', () => {
      state.tab = btn.dataset.tab;
      haptic('light');
      renderView();
      window.scrollTo({ top: 0, behavior: 'instant' });
    });
  });

  registerBackButton(() => {
    if (state.overlayCloser) {
      state.overlayCloser();
      return true;
    }
    if (state.tab !== 'chapters') {
      state.tab = 'chapters';
      renderView();
      return true;
    }
    const now = Date.now();
    if (now - state.lastBackAt < 1800) return false;
    state.lastBackAt = now;
    toast('再按一次返回键退出奶蛙药理');
    return true;
  });

  renderView();
  initSplash();
}

bootstrap();

import { EXAMS } from '../content';
import { EXAM_ICON } from '../content/extras';
import { weakTypes as getWeakTypes, reportOf } from '../engine/exam';
import { h } from './dom';
import { icon } from './icons';

const points = (n) => (Math.round(n * 100) / 100).toLocaleString('vi-VN');
// Chỉ giữ lựa chọn hiển thị trong phiên mở phòng.
const lobbySmall = matchMedia('(max-width:820px)');
const hallButton = (text, cls, fn, attr = {}) =>
  h('button', { type: 'button', class: cls, onclick: fn, ...attr }, text);
export function hallList(app) {
  const ex = app.exams,
    bank = EXAMS.filter((x) => !x.base);
  const c = (app.catalog ??= { track: 'all', selected: null, sheet: false, results: 'overview', top: 0 });
  const items = bank.map((base) => {
    let variant = EXAMS.find((v) => v.base === base.id),
      item = ex.pickLevel(base, variant),
      card = ex.card(base),
      last = ex.save.examHistory.filter((h) => h.exam === item.id).at(-1);
    const resume = ex.going(item.id),
      pr = ex.save.sittings['tap:' + item.id];
    return { base, variant, item, card, last, resume, prac: !!pr && !['intro', 'done'].includes(pr.phase) };
  });
  const current = items.find((a) => a.resume || a.prac);
  if (!c.selected) {
    c.selected = current?.base.id || items[0].base.id;
    c.returned = !!current;
  }
  const subset = items.filter((a) => c.track === 'all' || a.base.track === c.track);
  const chosen = subset.find((a) => a.base.id === c.selected) || subset[0];
  c.selected = chosen.base.id;
  c.pickTrack = (key) => {
    c.track = key;
    c.sheet = false;
    c.top = 0;
    c.returned = true;
    c.selected =
      items.find((a) => (key === 'all' || a.base.track === key) && (a.resume || a.prac))?.base.id ||
      items.find((a) => key === 'all' || a.base.track === key).base.id;
    app.render();
    app.panel.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true });
  };
  const bar = h(
    'nav',
    { class: 'catalog-tabs', 'aria-label': 'Nhóm đề' },
    [
      ['all', 'Tất cả'],
      ['MT', 'MT'],
      ['Consulting', 'Consulting'],
    ].map(([key, name]) =>
      hallButton(
        [name, h('small', {}, items.filter((a) => key === 'all' || a.base.track === key).length)],
        'cat-btn',
        () => c.pickTrack(key),
        {
          'aria-pressed': String(c.track === key),
          'aria-label':
            key === 'MT' ? 'Management Trainee' : key === 'Consulting' ? 'Management Consulting' : name,
        },
      ),
    ),
  );
  const list = h(
    'div',
    { class: 'catalog-list' },
    subset.map((a) => {
      const { base, item, variant, card, last, resume, prac } = a;
      const facts = [...card.querySelectorAll('.exam-facts li')].map((el) => el.textContent);
      const isSelected = a === chosen;
      const title = card.querySelector('h3').textContent;
      const badge = resume
        ? 'Đang thi'
        : prac
          ? 'Đang luyện'
          : last
            ? 'Lần trước ' + points(last.got) + '/' + last.max
            : variant
              ? '2 mức'
              : item.level
                ? 'Cực khó'
                : base.id === 'lam-quen'
                  ? 'Khởi động'
                  : '';
      const meta = [
        facts[0].replace(' phút ', '′ ').replace(' giây', '″'),
        facts[1],
        item.lang === 'en' ? 'EN' : 'VI',
      ];
      if (c.track === 'all') meta.unshift(base.track);
      return hallButton(
        [
          h('span', { class: 'tile-icon' }, icon(EXAM_ICON[base.id] || 'list')),
          h(
            'span',
            { class: 'tile-caption' },
            h('strong', {}, title),
            h('span', { class: 'tile-meta' }, meta.join(' · ')),
          ),
          badge &&
            h(
              'small',
              {
                class:
                  'tile-level ' +
                  (resume || prac || last ? 'recent' : variant ? 'dual' : item.level ? 'tough' : ''),
              },
              badge,
            ),
          h('span', { class: 'chev', 'aria-hidden': true }, '›'),
        ],
        'exam-tile',
        () => {
          c.top = app.panel.scrollTop;
          c.selected = base.id;
          c.sheet = lobbySmall.matches;
          app.render();
          if (!c.sheet) app.root.querySelector('.room-ticket h3')?.focus({ preventScroll: true });
        },
        {
          'data-family': base.track,
          'data-id': base.id,
          'aria-current': isSelected ? 'true' : false,
          'aria-haspopup': lobbySmall.matches ? 'dialog' : false,
        },
      );
    }),
  );
  const weakTypes = getWeakTypes(ex.save.examHistory);
  const weak =
    weakTypes.length > 0 &&
    h(
      'div',
      { class: 'lesson' },
      h(
        'ul',
        { class: 'bars' },
        weakTypes.slice(0, 4).map((w) => ex.bar(w.type, w.percent, w.percent + '%')),
      ),
      h('p', { class: 'fine' }, 'Tính từ lượt gần nhất của mỗi đề.'),
      ex.drillButton(weakTypes[0].type, 'ghost'),
    );
  c.card = chosen.card;
  c.card.querySelector('h3').setAttribute('tabindex', '-1');
  c.card.querySelector('.exam-icon').remove();
  c.card.querySelector('.exam-family').textContent = chosen.item.family;
  const actions = c.card.querySelector('.row');
  if (!c.card.querySelector('.exam-facts li:nth-child(3)'))
    c.card.querySelector('.exam-facts').append(h('li', {}, icon('service'), 'Tiếng Việt'));
  if (chosen.item.id === 'lam-quen')
    c.card
      .querySelector('.exam-card>p')
      ?.replaceChildren('Thử từng dạng câu trước khi vào đề dài. Có 10 câu tính điểm và 1 câu tự chấm.');
  const primary = actions.querySelector('.primary');
  primary.textContent = chosen.resume ? 'Làm tiếp' : chosen.last ? 'Thi lại' : 'Thi tính giờ';
  if (!chosen.item.sections.some((s) => s.minutes || s.secondsPerQuestion))
    primary.textContent = chosen.resume ? 'Làm tiếp' : 'Vào thi';
  const learn = actions.querySelector('[data-key^="practice-"]');
  if (chosen.prac) learn.textContent = 'Luyện tiếp';
  if (chosen.prac && !chosen.resume) {
    learn.className = 'primary';
    primary.className = 'ghost';
    actions.prepend(learn);
  }
  c.card.append(actions);
  c.card.addEventListener(
    'change',
    (ev) => {
      if (ev.target.closest('.levels-pick'))
        queueMicrotask(() =>
          app.root.querySelector('.room-ticket input:checked')?.focus({ preventScroll: true }),
        );
    },
    true,
  );
  const jump =
    current &&
    current !== chosen &&
    hallButton('Bài đang làm', 'jump-back', () => {
      c.track = 'all';
      c.selected = current.base.id;
      c.top = 0;
      c.returned = true;
      c.sheet = lobbySmall.matches;
      app.render();
    });
  return [
    h(
      'div',
      { class: 'catalog-header' },
      h(
        'div',
        { class: 'cat-title' },
        h('h1', { tabindex: -1 }, 'Chọn đề'),
        jump ||
          (weak
            ? hallButton('Nên luyện gì?', 'weak-open', () => {
                const el = app.panel.querySelector('.more-weak');
                el.open = true;
                el.scrollIntoView({ block: 'end' });
                el.querySelector('summary').focus({ preventScroll: true });
              })
            : h('span', {}, 'MNT 2  /  PHÒNG THI')),
      ),
      bar,
    ),
    list,
    weak && h('details', { class: 'more-weak' }, h('summary', {}, 'Dạng câu nên luyện thêm'), weak),
    h(
      'p',
      { class: 'fine hall-foot' },
      'Đề mô phỏng do MNT 2 biên soạn. Khi thi tính giờ, bạn chỉ xem đáp án sau khi nộp bài.',
    ),
  ].filter(Boolean);
}
export function mountExam(app) {
  app.examObserver?.disconnect();
  app.statObserver?.disconnect();
  app.panel.oninput = null;
  for (const node of app.root.querySelectorAll('.room-pins,.room-ticket,.room-map')) node.remove();
  const { root, panel, catalog: c } = app,
    screen = root.dataset.screen;
  if (screen !== 'hall') {
    if (screen !== 'exam') delete root.dataset.paper;
    if (c) c.sheet = false;
    if (screen === 'exam') decoratePaper(app);
    return;
  }
  delete root.dataset.paper;
  c.results = 'overview';
  const wrap = root.querySelector('.stage-wrap');
  const keys = [
    ['MT', 'MT'],
    ['Consulting', 'Consulting'],
  ];
  wrap.append(
    h(
      'div',
      { class: 'room-map', 'aria-hidden': true },
      keys.map(([id]) =>
        h(
          'div',
          { class: 'map-zone', onclick: () => c.pickTrack(id) },
          Array.from({ length: 6 }, () => h('i')),
        ),
      ),
    ),
    h(
      'nav',
      { class: 'room-pins', 'aria-label': 'Khu thi' },
      keys.map(([key, title]) =>
        hallButton(title, 'room-pin', () => c.pickTrack(key), {
          'aria-pressed': String(c.track === key),
          'aria-label': 'Khu ' + (key === 'MT' ? 'Management Trainee' : 'Management Consulting'),
        }),
      ),
    ),
  );
  const small = lobbySmall.matches;
  const ticket = h(small ? 'dialog' : 'aside', { class: 'room-ticket', 'aria-label': 'Chi tiết đề' }, c.card);
  const close = () => {
    c.sheet = false;
    ticket.close();
    panel.querySelector('[aria-current]')?.focus({ preventScroll: true });
  };
  root.querySelector('.body').append(ticket);
  panel.scrollTop = c.top;
  if (small) {
    c.card.querySelector('h3').setAttribute('autofocus', '');
    ticket.prepend(hallButton('×', 'exit-sheet', close, { 'aria-label': 'Đóng chi tiết' }));
    ticket.oncancel = (ev) => {
      ev.preventDefault();
      close();
    };
    ticket.onclick = (ev) => {
      if (ev.target === ticket && ev.clientY < ticket.getBoundingClientRect().top) close();
    };
    if (c.sheet) {
      ticket.showModal();
      ticket.scrollTop = 0;
    }
  }
  if (!app.examResize) {
    app.examResize = () => {
      if (root.dataset.screen === 'hall') {
        c.sheet = false;
        app.render();
      }
    };
    lobbySmall.addEventListener('change', app.examResize);
  }
  panel.onscroll = () => {
    if (root.dataset.screen === 'hall') c.top = panel.scrollTop;
  };
  requestAnimationFrame(() => {
    if (!ticket.isConnected) return;
    panel.scrollTop = c.top;
    const selected = panel.querySelector('[aria-current]'),
      box = selected?.getBoundingClientRect();
    if (
      box &&
      (!small || c.returned) &&
      (box.bottom > innerHeight ||
        box.top < panel.querySelector('.catalog-header').getBoundingClientRect().bottom)
    )
      selected.scrollIntoView({ block: 'center' });
    c.returned = false;
  });
}
// Tất cả thao tác thay đổi bài làm đi qua nút và bộ xử lý gốc.
function decoratePaper(app) {
  const { panel: p, exams: x, root } = app,
    e = x.exam,
    t = x.now,
    s = e.sections[t.section],
    foot = p.querySelector('.cta');
  const ui = (app.catalog ??= { track: 'all', selected: null, sheet: false, results: 'overview', top: 0 });
  ui.returned = true;
  const id = e.id.replace(/^tap:/, '');
  const currentBase = EXAMS.find((row) => row.id === id);
  if (currentBase) {
    ui.selected = currentBase.base || currentBase.id;
    if (ui.track !== 'all' && ui.track !== currentBase.track) ui.track = 'all';
  }
  const mode = t.phase === 'done' ? 'done' : t.phase === 'intro' ? 'intro' : x.paused ? 'paused' : t.phase;
  root.dataset.paper = mode;
  if (mode !== 'done') ui.results = 'overview';
  if (mode === 'done') {
    examResults(app);
    return;
  }
  if (mode === 'intro' || mode === 'paused') {
    const lead = h(
      'div',
      { class: 'before-lead' },
      h(
        'div',
        { class: 'paper-kicker' },
        e.practice ? 'Luyện không tính giờ' : 'Thi tính giờ',
        h('span', {}, 'Phần ' + (t.section + 1) + ' / ' + e.sections.length),
      ),
    );
    const info = h('div', { class: 'before-info' });
    const intro = h('div', { class: 'before paper-arrive' }, lead, info);
    const heading = p.querySelector('h1'),
      rules = p.querySelector('.rules');
    lead.append(heading);
    if (mode === 'intro') p.querySelector(':scope>.fine')?.remove();
    const about = p.querySelector('.lead');
    if (about) lead.append(about);
    const strip = p.querySelector('.strip');
    if (strip) lead.append(strip.parentElement);
    if (rules) {
      const facts = rules.querySelector('.rule-facts');
      info.append(facts);
      if (rules.children.length) info.append(rules);
      const example = p.querySelector(':scope>.context');
      if (example) info.append(example);
    }
    lead.append(h('p', { class: 'fine' }, 'Đề mô phỏng do MNT 2 tự biên soạn.'));
    p.prepend(intro);
    if (mode === 'intro' && t.section === 0)
      foot.prepend(hallButton('Đổi đề', 'ghost', () => app.openHall()));
    if (!e.practice && mode === 'intro' && (s.minutes || s.secondsPerQuestion))
      foot.insertBefore(
        h('span', { class: 'start-tip' }, icon('clock'), 'Chưa tính giờ'),
        foot.querySelector('.primary'),
      );
    return;
  }
  const head = p.querySelector('.exam-head'),
    nav = p.querySelector('.exam-nav'),
    data = p.querySelector('.exam-data');
  if (!head) return;
  if (e.practice) {
    head.querySelector('.exam-clock small')?.remove();
    head.querySelector('.exam-clock').prepend(h('small', {}, 'Đã làm'));
  }
  const title = head.querySelector('.exam-top>span');
  if (mode === 'check') {
    title.textContent = 'Kiểm tra trước khi nộp';
    const answered = nav.querySelectorAll('.is-done').length;
    const details = h(
      'div',
      { class: 'check-list paper-arrive' },
      h(
        'p',
        { class: 'paper-kicker' },
        s.title,
        h('span', {}, answered + ' / ' + nav.children.length + ' đã trả lời'),
      ),
    );
    for (const el of [...p.children]) if (el !== head && el !== foot) details.append(el);
    foot.before(details);
    foot.prepend(foot.querySelector('.ghost'));
    return;
  }
  if (nav) {
    const line = h('div', { class: 'nav-line' });
    nav.before(line);
    line.append(nav);
    const stat = h('span', { class: 'nav-stat' });
    const refreshStat = () => {
      stat.textContent =
        nav.querySelectorAll('.is-done').length +
        '/' +
        nav.children.length +
        ' đã trả lời  ·  ' +
        nav.querySelectorAll('.is-flag').length +
        ' đánh dấu';
    };
    refreshStat();
    line.append(stat);
    app.statObserver = new MutationObserver(refreshStat);
    app.statObserver.observe(nav, { attributes: true, attributeFilter: ['class'], subtree: true });
    if (nav.children.length > 5) {
      const toggle = hallButton(
        'Tất cả',
        'mini-btn',
        () => {
          const has = nav.classList.toggle('all-questions');
          toggle.textContent = has ? 'Thu gọn' : 'Tất cả';
          toggle.setAttribute('aria-expanded', String(has));
          nav.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
        },
        { 'aria-expanded': 'false', 'aria-label': 'Toàn bộ số câu' },
      );
      line.append(toggle);
    }
    const flag = foot.querySelector('[data-key=flag]');
    if (flag) {
      foot.insertBefore(flag, foot.querySelector('#go'));
      flag.prepend(icon('start'));
    }
  }
  if (data) {
    const control = hallButton(
      ['Mở', h('span', { class: 'long' }, ' rộng'), ' dữ liệu'],
      'mini-btn data-btn',
      () => {
        const top = data.scrollTop,
          ph = document.createComment('exam-data');
        data.replaceWith(ph);
        const clock = h('b', { class: 'timer' }, x.timer.textContent),
          observer = new MutationObserver(() => {
            clock.textContent = x.timer.textContent;
            clock.className = x.timer.className;
          });
        observer.observe(x.timer, { childList: true, attributes: true });
        const light = h(
          'dialog',
          { class: 'data-dialog', 'aria-label': 'Xem dữ liệu' },
          h(
            'div',
            { class: 'data-dialog-top' },
            clock,
            hallButton('Đóng ×', 'ghost', () => light.close()),
          ),
          data,
        );
        if (data.querySelector('.chart-box')) {
          const zoom = hallButton('Phóng to +', 'mini-btn', () => {
            const big = light.classList.toggle('zoom-chart');
            zoom.textContent = big ? 'Thu nhỏ −' : 'Phóng to +';
            light.querySelector('.zoom-tip').hidden = !big;
          });
          light.querySelector('.data-dialog-top').insertBefore(zoom, light.querySelector('.ghost'));
          light
            .querySelector('.data-dialog-top')
            .after(
              h(
                'p',
                { class: 'fine zoom-tip', hidden: true },
                'Kéo ngang trên biểu đồ để xem các cột còn lại.',
              ),
            );
        }
        p.append(light);
        light.showModal();
        data.scrollTop = top;
        light.onclose = () => {
          observer.disconnect();
          if (ph.isConnected) {
            const pos = data.scrollTop;
            ph.replaceWith(data);
            data.scrollTop = pos;
            control.focus({ preventScroll: true });
          }
          light.remove();
        };
        app.examObserver = observer;
      },
      { 'aria-label': 'Mở rộng dữ liệu' },
    );
    (head.querySelector('.nav-line') || head.querySelector('.exam-top')).append(control);
    data.tabIndex = 0;
  }
  if (head.querySelector('.stages') && !head.querySelector('.site-track') && p.querySelector('.study-main')) {
    const current = head.querySelector('[aria-current]')?.textContent;
    if (current === 'Phân tích' || current === 'Báo cáo')
      foot.querySelector('#go')?.addEventListener('click', () => {
        if (x.asking) foot.classList.add('locked-warning');
      });
  }
  if (!nav && !head.querySelector('.stages') && !head.querySelector('.site-track')) {
    const msg = head.querySelector('.one-way span');
    if (msg) msg.textContent = 'Gửi xong không thể sửa';
  }
  foot.querySelector('#skip')?.addEventListener('click', () => {
    if (x.asking) foot.classList.add('locked-warning');
  });
  p.oninput = () => foot.classList.remove('locked-warning');
  const prompt = p.querySelector('#prompt');
  if (prompt) prompt.setAttribute('aria-live', 'polite');
}
function examResults(app) {
  const { panel: p, exams: x, catalog: u } = app,
    e = x.exam,
    t = x.now,
    result = reportOf(e, t);
  const score = p.querySelector('.score'),
    lesson = p.querySelector('.lesson'),
    chart = p.querySelector('.rhythm'),
    types = p.querySelector('.types'),
    foot = p.querySelector('.cta');
  const own = result.rows.filter((a) => a.mark === 'self').length;
  const miss = result.rows.filter((a) => a.mark !== 'right').length;
  score.querySelector('h1').textContent = 'Kết quả bài làm';
  score.querySelector('.ring b').textContent = points(result.percent) + '%';
  const meta = score.querySelector('.fine');
  meta.textContent = own
    ? result.max + ' câu tính điểm · ' + own + ' câu tự chấm riêng.'
    : 'Điểm luyện tập của bạn, không phải ngưỡng tuyển dụng.';
  const summary = h('section', { class: 'outcome-summary' }, score, lesson);
  lesson.querySelector('h2').textContent = 'Điều cần nhớ';
  const views = {
    overview: h('div', { class: 'outcome-page' }, summary),
    types: h('div', { class: 'outcome-page' }, types),
    solutions: h('div', { class: 'outcome-page' }),
  };
  const headings = [...p.querySelectorAll(':scope>h2')];
  const labels = Object.keys(views);
  const select = (id, focus = true) => {
    u.results = id;
    for (const key of labels) views[key].hidden = key !== id;
    for (const b of tabs.children) b.setAttribute('aria-pressed', String(id === b.dataset.tabid));
    if (focus) p.scrollTop = 0;
  };
  const tabs = h(
    'nav',
    { class: 'result-tabs', 'aria-label': 'Kết quả' },
    labels.map((key, i) =>
      hallButton(['Tổng quan', 'Theo dạng', 'Lời giải'][i], 'cat-btn', () => select(key), {
        'data-tabid': key,
      }),
    ),
  );
  views.overview.append(
    h('section', { class: 'time-graph' }, headings[0], chart.previousElementSibling, chart),
  );
  views.types.prepend(headings[1]);
  const filters = p.querySelector(':scope>.row');
  views.solutions.append(headings[2], filters, ...p.querySelectorAll(':scope>.review'));
  if (!views.solutions.querySelector('.review'))
    views.solutions.append(
      h('p', { class: 'fine' }, 'Bạn đã làm đúng tất cả câu tính điểm. Chọn “Tất cả” để xem lời giải.'),
    );
  const action = hallButton(
    miss ? 'Xem lại ' + miss + ' câu →' : 'Xem tất cả lời giải →',
    'jump-solution',
    () => {
      if (miss && x.filter !== 'miss') {
        u.results = 'solutions';
        filters.firstChild.click();
      } else if (!miss && x.filter !== 'all') {
        u.results = 'solutions';
        filters.lastChild.click();
      } else select('solutions');
    },
  );

  lesson.append(action);
  if (own)
    lesson.append(
      h('p', { class: 'self-help' }, 'Trong ' + miss + ' câu cần xem lại có ' + own + ' câu tự chấm.'),
    );
  const old = lesson.querySelector('ul');
  if (!old.children.length) old.remove();
  for (const other of [...p.children]) if (other !== foot) views.overview.append(other);
  p.prepend(tabs, ...Object.values(views));
  chart.addEventListener(
    'click',
    (ev) => {
      if (ev.target.closest('button')) u.results = 'solutions';
    },
    true,
  );
  for (const btn of filters.children) btn.addEventListener('click', () => (u.results = 'solutions'), true);
  foot.prepend(foot.querySelector('.ghost'));

  select(u.results || 'overview', false);
}

import './styles.css';
import { AGE_MAX, AGE_MIN, type ChartResult } from './core/chart';
import { parseISO, toISO, today, type YMD } from './core/dates';
import { LEAP_SPLIT_DAY, animalRu, toLunar } from './core/lunar';
import { fit, periods, type Period, type Want } from './core/predict';
import { escapeHtml, fullDate, range, resultText, shortRange, years } from './ui/format';
import { icons } from './ui/icons';
import { registerServiceWorker } from './ui/sw';

// ---------- Хранение (только localStorage этого устройства) ----------
const KEY = 'darius:v1';
interface Saved { birth: string | null; want: Want }
function load(): Saved {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Saved> | null;
    const want: Want = v?.want === 'boy' || v?.want === 'girl' ? v.want : 'all';
    return { birth: parseISO(v?.birth ?? null) ? v!.birth! : null, want };
  } catch {
    return { birth: null, want: 'all' };
  }
}
function save(s: Saved): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* приватный режим и т. п. — просто не запоминаем */ }
}
function clear(): void {
  try { localStorage.removeItem(KEY); } catch { /* ничего */ }
}

// ---------- Состояние ----------
const saved = load();
let birth: YMD | null = parseISO(saved.birth);
let want: Want = saved.want;
let now = today();
const open = new Set<string>();

const app = document.getElementById('app')!;

function chip(r: ChartResult, label = ''): string {
  const cls = r ?? 'out';
  const icon = r === 'boy' ? icons.boy : r === 'girl' ? icons.girl : icons.out;
  return `<span class="chip ${cls}">${icon}${label ? `<small>${label}</small>` : ''}${resultText(r)}</span>`;
}

const ordinal = (n: number) => `${n}-й`;
const ordinalIns = (n: number) => `${n}-м`;
const CN_MONTH = ['', '正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊'];

function monthLabel(p: Period): string {
  if (!p.leap) return `${ordinal(p.lunarMonth)} лунный месяц`;
  return `високосный ${ordinal(p.lunarMonth)}, ${p.half === 1 ? `дни 1–${LEAP_SPLIT_DAY}` : `дни ${LEAP_SPLIT_DAY + 1}–конец`} → как ${ordinal(p.tableMonth)}`;
}

function headChips(p: Period): string {
  const preds = p.segments.map((s) => s.prediction!);
  const a = preds[0].resultA;
  const bs = [...new Set(preds.map((x) => x.resultB))];
  if (bs.length === 1 && bs[0] === a) return chip(a);
  const b = bs.length === 1 ? chip(bs[0], 'B · ') : `<span class="chip out"><small>B · </small>по-разному</span>`;
  return chip(a, 'A · ') + b;
}

function card(p: Period, birthLunarYear: number | null): string {
  const id = toISO(p.start);
  const expanded = open.has(id);
  const f = fit(p, want);
  const has = p.segments[0].prediction !== null;
  const diverge = has && p.segments.some((s) => s.prediction!.diverge);
  const fitLabel = f === 'match' ? 'совпадает с выбором' : f === 'partial' ? 'совпадает по одному из способов' : f === 'none' ? 'не совпадает с выбором' : '';
  const head = `
    <button class="card-head" type="button" aria-expanded="${expanded}" aria-controls="b-${id}" data-id="${id}">
      <span class="row1">
        <span class="dates">${range(p.start, p.end)}${p.current ? ' <span class="now">сейчас</span>' : ''}</span>
        <span class="chevron">${icons.chevron}</span>
      </span>
      <span class="meta">${monthLabel(p)} · ${p.lunarYear} ${p.ganzhi}</span>
      ${has ? `<span class="chips">${headChips(p)}</span>` : ''}
      ${f === 'partial' ? `<span class="fit-note">${fitLabel}</span>` : ''}
      ${diverge ? `<span class="warn-line">${icons.warn}Способы расчёта возраста расходятся</span>` : ''}
      ${fitLabel && f !== 'partial' ? `<span class="visually-hidden">${fitLabel}</span>` : ''}
    </button>`;
  return `<li class="card fit-${f}">${head}<div class="card-body" id="b-${id}" ${expanded ? '' : 'hidden'}>${details(p, birthLunarYear)}</div></li>`;
}

function details(p: Period, birthLunarYear: number | null): string {
  const monthText = p.leap
    ? `високосный ${ordinal(p.lunarMonth)} (闰${CN_MONTH[p.lunarMonth]}月); ${p.half === 1 ? `дни 1–${LEAP_SPLIT_DAY} считаются ${ordinalIns(p.lunarMonth)} месяцем` : `дни ${LEAP_SPLIT_DAY + 1}–конец считаются ${ordinalIns(p.tableMonth)} месяцем`}`
    : `${ordinal(p.lunarMonth)} (${CN_MONTH[p.lunarMonth]}月)`;
  let html = `<dl>
    <dt>Лунный месяц</dt><dd>${monthText}</dd>
    <dt>Лунный год</dt><dd>${p.lunarYear} · ${p.ganzhi}, год ${animalRu(p.animal)}</dd>
    <dt>Столбец таблицы</dt><dd>${p.tableMonth}</dd>
  </dl>`;
  if (!birth || birthLunarYear === null) {
    return html + `<p class="hint">Укажите дату рождения жены, чтобы увидеть возраст и прогноз.</p>`;
  }
  const s0 = p.segments[0].prediction!;
  const age = (n: number) => `${years(n)}${n < AGE_MIN || n > AGE_MAX ? ' (таблица — только 18–45)' : ''}`;
  const wayA = `<div class="way"><h3>Способ A — классический 虚岁</h3>
      <p>лунный год месяца − лунный год рождения + 1 = ${p.lunarYear} − ${birthLunarYear} + 1</p>
      <div class="res">Возраст: <b>${age(s0.ageA)}</b> ${chip(s0.resultA)}</div></div>`;
  const wayB = `<div class="way"><h3>Способ B — упрощённый</h3>
      <p>обычный год − год рождения + 1</p>
      ${p.segments
        .map((s) => {
          const x = s.prediction!;
          const when = p.segments.length > 1 ? `${shortRange(s.start, s.end)}: ` : '';
          return `<p class="formula">${when}${s.start.y} − ${birth!.y} + 1</p><div class="res">Возраст: <b>${age(x.ageB)}</b> ${chip(x.resultB)}</div>`;
        })
        .join('')}</div>`;
  html += `<div class="ways">${wayA}${wayB}</div>`;
  if (p.segments.some((s) => s.prediction!.diverge)) {
    const resultsDiffer = p.segments.some((s) => s.prediction!.resultA !== s.prediction!.resultB);
    html += `<div class="warn" role="note">${icons.warn}<p><b>Способы расчёта возраста расходятся.</b> ${
      resultsDiffer
        ? 'Для этого месяца способы дают разный результат по таблице — однозначного ответа нет.'
        : 'Возраст получается разный, но результат по таблице одинаковый.'
    }</p></div>`;
  }
  return html;
}

function wantOption(value: Want, label: string, icon: string): string {
  return `<label><input type="radio" name="want" value="${value}" ${want === value ? 'checked' : ''}><span>${icon}${label}</span></label>`;
}

function render(): void {
  const list = periods(now, birth, 24);
  const birthLunarYear = birth ? toLunar(birth).year : null;
  const scrollY = window.scrollY;
  app.innerHTML = `
    <header class="top">
      ${icons.moon}
      <div><h1 class="brand">Darius</h1><p class="tagline">Народная таблица 清宫表 по лунному календарю</p></div>
    </header>
    <main>
      <section class="panel" aria-label="Данные">
        <label class="field-label" for="birth">Дата рождения жены</label>
        <div class="datefield">
          <span class="${birth ? '' : 'placeholder'}">${birth ? escapeHtml(fullDate(birth)) : 'Выберите дату'}</span>
          ${icons.calendar}
          <input id="birth" type="date" min="1950-01-01" max="${toISO(now)}" value="${birth ? toISO(birth) : ''}" aria-describedby="birth-hint">
        </div>
        <p class="hint" id="birth-hint">${birth ? `Лунный год рождения: ${birthLunarYear} (${escapeHtml(toLunar(birth).ganzhi)})` : 'Нужна только дата рождения матери — данные отца таблица не использует.'}</p>
        <fieldset class="want">
          <legend>Хотим</legend>
          <div class="segmented">
            ${wantOption('boy', 'Мальчик', icons.boy)}
            ${wantOption('girl', 'Девочка', icons.girl)}
            ${wantOption('all', 'Показать всё', icons.both)}
          </div>
        </fieldset>
      </section>

      <div class="list-head"><h2>24 лунных месяца вперёд</h2><p>по дате зачатия</p></div>
      ${birth ? '' : '<p class="empty">Укажите дату рождения — появятся возраст и прогноз для каждого месяца.</p>'}
      <ul class="months">${list.map((p) => card(p, birthLunarYear)).join('')}</ul>

      ${howItWorks()}

      <div class="actions">
        <button class="btn danger" type="button" id="clear">Очистить данные</button>
        <p class="privacy">Данные хранятся только на этом устройстве и никуда не отправляются.</p>
      </div>
    </main>
    <footer class="honest">Народная таблица. Проверка на 2,8&nbsp;млн родов (Швеция, Villamor 2010) показала точность около 50% — как монетка.</footer>
  `;
  window.scrollTo(0, scrollY);
}

function howItWorks(): string {
  return `<details class="how" id="how">
    <summary>Как это считается <span class="chevron">${icons.chevron}</span></summary>
    <div class="how-body">
      <h3>Что это за таблица</h3>
      <p>清宫表 («таблица из императорского дворца») — народная таблица. Она использует только два числа: условный лунный возраст матери (虚岁, 18–45) и лунный месяц зачатия (1–12). Данные отца не нужны.</p>
      <h3>Месяц</h3>
      <p>Берётся лунный месяц <b>даты зачатия</b> (не последней менструации). Даты лунных месяцев переведены в обычные с помощью библиотеки lunar-javascript и сверены с таблицами Гонконгской обсерватории (1960–2031, каждый день).</p>
      <h3>Високосный месяц (闰月)</h3>
      <p>Иногда в лунном году 13 месяцев: один повторяется. Дни 1–15 такого месяца считаются его номером, дни 16–конец — номером следующего месяца. В ближайшие годы это 闰五月 2028 года: 23 июня — 7 июля считаются 5-м месяцем, 8–21 июля — 6-м.</p>
      <h3>Возраст — двумя способами</h3>
      <ul>
        <li><b>A — классический 虚岁:</b> лунный год зачатия − лунный год рождения + 1. Лунный год начинается с китайского Нового года (конец января — середина февраля).</li>
        <li><b>B — упрощённый:</b> обычный год зачатия − обычный год рождения + 1.</li>
      </ul>
      <p>Они расходятся, если дата рождения или дата зачатия попадает между 1 января и китайским Новым годом. Тогда показаны оба результата и предупреждение «Способы расчёта возраста расходятся».</p>
      <h3>Откуда значения клеток</h3>
      <p>Опубликованные версии таблицы немного отличаются. Мы сравнили 9 версий (7 китайских сайтов, включая Байду Байкэ, и 2 англоязычных) клетка за клеткой и взяли значение по большинству. Расхождения были в 68 клетках из 336, почти все — из одной версии; ничьих не было. <a href="https://github.com/abazaryan/darius/blob/main/docs/chart-report.md" target="_blank" rel="noopener noreferrer">Подробный отчёт</a>.</p>
      <h3>Насколько это точно</h3>
      <p>Научной основы у таблицы нет. Проверка на 2,8 млн родов в Швеции (Villamor и соавт., <i>Paediatric and Perinatal Epidemiology</i>, 2010) показала точность около 50% — как подбрасывание монетки.</p>
      <p class="callout">Не пропускайте циклы ради „нужного“ месяца — это снижает шанс забеременеть.</p>
    </div>
  </details>`;
}

// ---------- События ----------
app.addEventListener('change', (e) => {
  const t = e.target as HTMLInputElement;
  if (t.id === 'birth') {
    birth = parseISO(t.value);
    save({ birth: birth ? toISO(birth) : null, want });
    render();
    document.getElementById('birth')?.focus({ preventScroll: true });
  } else if (t.name === 'want') {
    want = t.value as Want;
    save({ birth: birth ? toISO(birth) : null, want });
    const howOpen = (document.getElementById('how') as HTMLDetailsElement | null)?.open;
    render();
    if (howOpen) (document.getElementById('how') as HTMLDetailsElement).open = true;
    (document.querySelector(`input[name="want"][value="${want}"]`) as HTMLInputElement | null)?.focus({ preventScroll: true });
  }
});

app.addEventListener('click', (e) => {
  const target = e.target as HTMLElement;
  const input = target.closest<HTMLInputElement>('.datefield input');
  if (input) {
    // На компьютере клик по полю открывает календарь целиком, а не только по значку.
    try { input.showPicker?.(); } catch { /* не поддерживается — сработает стандартное поведение */ }
    return;
  }
  const head = target.closest<HTMLButtonElement>('.card-head');
  if (head) {
    const id = head.dataset.id!;
    const body = document.getElementById(`b-${id}`)!;
    const willOpen = head.getAttribute('aria-expanded') !== 'true';
    head.setAttribute('aria-expanded', String(willOpen));
    body.hidden = !willOpen;
    if (willOpen) open.add(id); else open.delete(id);
    return;
  }
  if (target.closest('#clear')) {
    if (!confirm('Удалить сохранённую дату рождения и выбор с этого устройства?')) return;
    clear();
    birth = null;
    want = 'all';
    open.clear();
    render();
  }
});

// Если приложение долго открыто — переход через полночь обновляет «сейчас» и список.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  const t = today();
  if (toISO(t) !== toISO(now)) { now = t; render(); }
});

render();
registerServiceWorker();

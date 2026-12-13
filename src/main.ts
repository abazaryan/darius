import './styles.css';
import { AGE_MAX, AGE_MIN, type ChartResult } from './core/chart';
import { parseISO, toISO, today, ymd, type YMD } from './core/dates';
import { LEAP_SPLIT_DAY, toLunar } from './core/lunar';
import { fit, periods, type Period, type Want } from './core/predict';
import { japaneseMonths, jpFit, type JpMonth, type JpPrediction } from './core/japanese';
import { daysInMonth, escapeHtml, fullDate, MONTH_NAMES, monthYear, range, resultText, shortRange, years } from './ui/format';
import { emblem } from './ui/emblem';
import { icons } from './ui/icons';
import { registerServiceWorker } from './ui/sw';

// ---------- Хранение (только localStorage этого устройства) ----------
const KEY = 'darius:v1';
type Section = 'cn' | 'jp';
interface Saved { birth: string | null; want: Want; father: number | null; section: Section }
function load(): Saved {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Saved> | null;
    const want: Want = v?.want === 'boy' || v?.want === 'girl' ? v.want : 'all';
    const father = Number.isInteger(v?.father) && v!.father! >= 1 && v!.father! <= 12 ? v!.father! : null;
    const section: Section = v?.section === 'jp' ? 'jp' : 'cn';
    return { birth: parseISO(v?.birth ?? null) ? v!.birth! : null, want, father, section };
  } catch {
    return { birth: null, want: 'all', father: null, section: 'cn' };
  }
}
function save(): void {
  const s: Saved = { birth: birth ? toISO(birth) : null, want, father, section };
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* приватный режим и т. п. — просто не запоминаем */ }
}
function clear(): void {
  try { localStorage.removeItem(KEY); } catch { /* ничего */ }
}

// ---------- Состояние ----------
const saved = load();
let birth: YMD | null = parseISO(saved.birth);
let want: Want = saved.want;
/** Месяц рождения мужа (1–12) — только для японской таблицы. */
let father: number | null = saved.father;
let section: Section = saved.section;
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
      <span class="meta">${monthLabel(p)} · ${p.lunarYear}, год ${p.animal}</span>
      ${has ? `<span class="chips">${headChips(p)}</span>` : ''}
      ${f === 'partial' ? `<span class="fit-note">${fitLabel}</span>` : ''}
      ${diverge ? `<span class="warn-line">${icons.warn}Способы расчёта возраста расходятся</span>` : ''}
      ${fitLabel && f !== 'partial' ? `<span class="visually-hidden">${fitLabel}</span>` : ''}
    </button>`;
  return `<li class="card fit-${f}">${head}<div class="card-body" id="b-${id}" ${expanded ? '' : 'hidden'}>${details(p, birthLunarYear)}</div></li>`;
}

function details(p: Period, birthLunarYear: number | null): string {
  const monthText = p.leap
    ? `високосный ${ordinal(p.lunarMonth)} (жуньюэ); ${p.half === 1 ? `дни 1–${LEAP_SPLIT_DAY} считаются ${ordinalIns(p.lunarMonth)} месяцем` : `дни ${LEAP_SPLIT_DAY + 1}–конец считаются ${ordinalIns(p.tableMonth)} месяцем`}`
    : ordinal(p.lunarMonth);
  let html = `<dl>
    <dt>Лунный месяц</dt><dd>${monthText}</dd>
    <dt>Лунный год</dt><dd>${p.lunarYear}, год ${p.animal} (${p.ganzhi})</dd>
    <dt>Столбец таблицы</dt><dd>${p.tableMonth}</dd>
  </dl>`;
  if (!birth || birthLunarYear === null) {
    return html + `<p class="hint">Укажите дату рождения жены, чтобы увидеть возраст и прогноз.</p>`;
  }
  const s0 = p.segments[0].prediction!;
  const age = (n: number) => `${years(n)}${n < AGE_MIN || n > AGE_MAX ? ' (таблица — только 18–45)' : ''}`;
  const wayA = `<div class="way"><h3>Способ A — классический (сюйсуй)</h3>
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

function birthField(hint: string): string {
  return `
        <label class="field-label" for="birth">Дата рождения жены</label>
        <div class="datefield">
          <span class="${birth ? '' : 'placeholder'}">${birth ? escapeHtml(fullDate(birth)) : 'Выберите дату'}</span>
          ${icons.calendar}
          <input id="birth" type="date" min="1950-01-01" max="${toISO(now)}" value="${birth ? toISO(birth) : ''}" aria-describedby="birth-hint">
        </div>
        <p class="hint" id="birth-hint">${hint}</p>`;
}

function wantField(): string {
  return `
        <fieldset class="want">
          <legend>Хотим</legend>
          <div class="segmented">
            ${wantOption('boy', 'Мальчик', icons.boy)}
            ${wantOption('girl', 'Девочка', icons.girl)}
            ${wantOption('all', 'Показать всё', icons.both)}
          </div>
        </fieldset>`;
}

function sectionOption(value: Section, label: string): string {
  return `<label><input type="radio" name="section" value="${value}" ${section === value ? 'checked' : ''}><span>${label}</span></label>`;
}

function render(): void {
  const scrollY = window.scrollY;
  const jp = section === 'jp';
  app.innerHTML = `
    <header class="top">
      ${emblem}
      <div><h1 class="brand">Darius</h1><p class="tagline">${jp ? 'Японская народная таблица по месяцам рождения' : 'Китайская народная таблица по лунному календарю'}</p></div>
    </header>
    <fieldset class="sections">
      <legend class="visually-hidden">Таблица</legend>
      <div class="segmented two">
        ${sectionOption('cn', 'Китайская')}
        ${sectionOption('jp', 'Японская')}
      </div>
    </fieldset>
    <main>
      ${jp ? japaneseMain() : chineseMain()}

      <div class="actions">
        <button class="btn danger" type="button" id="clear">Очистить данные</button>
        <p class="privacy">Данные хранятся только на этом устройстве и никуда не отправляются.</p>
      </div>
    </main>
    <footer class="honest">${
      jp
        ? 'Народная таблица. Научных доказательств точности нет.'
        : 'Народная таблица. Проверка на 2,8&nbsp;млн родов (Швеция, Villamor 2010) показала точность около 50% — как монетка.'
    }</footer>
  `;
  window.scrollTo(0, scrollY);
}

function chineseMain(): string {
  const list = periods(now, birth, 24);
  const birthLunarYear = birth ? toLunar(birth).year : null;
  return `
      <section class="panel" aria-label="Данные">
        ${birthField(birth ? `Лунный год рождения: ${birthLunarYear}, год ${toLunar(birth).animal}` : 'Нужна только дата рождения матери — данные отца таблица не использует.')}
        ${wantField()}
      </section>

      <div class="list-head"><h2>24 лунных месяца вперёд</h2><p>по дате зачатия</p></div>
      ${birth ? '' : '<p class="empty">Укажите дату рождения — появятся возраст и прогноз для каждого месяца.</p>'}
      <ul class="months">${list.map((p) => card(p, birthLunarYear)).join('')}</ul>

      ${howItWorks()}`;
}

// ---------- Японская таблица ----------
const STRENGTH_TEXT = { slight: 'небольшой перевес', strong: 'большой перевес', even: 'без перевеса' } as const;

function jpChip(x: JpPrediction): string {
  const cls = x.lean === 'even' ? 'out' : x.lean;
  const icon = x.lean === 'boy' ? icons.boy : x.lean === 'girl' ? icons.girl : icons.both;
  const text = x.lean === 'boy' ? 'Мальчик' : x.lean === 'girl' ? 'Девочка' : 'Поровну';
  return `<span class="chip ${cls}">${icon}${text}</span><span class="strength">${STRENGTH_TEXT[x.strength]}, ${x.boy}&nbsp;:&nbsp;${x.girl}</span>`;
}

const xs = (n: number) => `<span class="marks" aria-hidden="true">${'×'.repeat(n)}</span>`;

function jpCard(m: JpMonth): string {
  const id = `jp-${m.year}-${m.month}`;
  const expanded = open.has(id);
  const x = m.prediction;
  const f = jpFit(m, want);
  const fitLabel = f === 'match' ? 'совпадает с выбором' : f === 'even' ? 'без перевеса' : f === 'none' ? 'не совпадает с выбором' : '';
  const head = `
    <button class="card-head" type="button" aria-expanded="${expanded}" aria-controls="b-${id}" data-id="${id}">
      <span class="row1">
        <span class="dates">${monthYear(m.year, m.month)}${m.current ? ' <span class="now">сейчас</span>' : ''}</span>
        <span class="chevron">${icons.chevron}</span>
      </span>
      ${x ? `<span class="meta">Код пары ${x.code}</span><span class="chips">${jpChip(x)}</span>` : ''}
      ${fitLabel ? `<span class="visually-hidden">${fitLabel}</span>` : ''}
    </button>`;
  return `<li class="card fit-${f}">${head}<div class="card-body" id="b-${id}" ${expanded ? '' : 'hidden'}>${jpDetails(m)}</div></li>`;
}

function jpDetails(m: JpMonth): string {
  const mother = birth ? birth.m : null;
  let html = `<dl>
    <dt>Месяц зачатия</dt><dd>${range(ymd(m.year, m.month, 1), ymd(m.year, m.month, daysInMonth(m.year, m.month)))}</dd>
    ${m.prediction ? `<dt>Код пары</dt><dd>${m.prediction.code} (жена — ${MONTH_NAMES[mother! - 1]}, муж — ${MONTH_NAMES[father! - 1]})</dd>` : ''}
  </dl>`;
  if (!m.prediction) {
    return html + `<p class="hint">${jpMissing()}</p>`;
  }
  const x = m.prediction;
  const verdict =
    x.lean === 'even'
      ? 'Отметок поровну — таблица не отдаёт предпочтения ни мальчику, ни девочке.'
      : `По таблице ${x.strength === 'strong' ? 'большой' : 'небольшой'} перевес в сторону ${x.lean === 'boy' ? 'мальчика' : 'девочки'}.`;
  html += `<div class="way">
      <h3>Отметки в таблице</h3>
      <p class="formula">Мальчик: ${xs(x.boy)} <b>${x.boy}</b></p>
      <p class="formula">Девочка: ${xs(x.girl)} <b>${x.girl}</b></p>
      <div class="res">${jpChip(x)}</div>
      <p class="formula">${verdict}</p>
    </div>`;
  return html;
}

function jpMissing(): string {
  if (!father && !birth) return 'Укажите месяц рождения мужа и дату рождения жены — появится прогноз для каждого месяца.';
  if (!father) return 'Укажите месяц рождения мужа — появится прогноз для каждого месяца.';
  return 'Укажите дату рождения жены — появится прогноз для каждого месяца.';
}

function japaneseMain(): string {
  const list = japaneseMonths(now, father, birth ? birth.m : null, 24);
  const options = MONTH_NAMES.map((n, i) => `<option value="${i + 1}" ${father === i + 1 ? 'selected' : ''}>${n}</option>`).join('');
  return `
      <section class="panel" aria-label="Данные">
        <label class="field-label" for="father">Месяц рождения мужа</label>
        <div class="selectfield">
          <select id="father" aria-describedby="father-hint">
            <option value="" ${father ? '' : 'selected'}>Выберите месяц</option>
            ${options}
          </select>
          ${icons.chevron}
        </div>
        <p class="hint" id="father-hint">Только месяц — год и день таблица не использует.</p>
        ${
          birth
            ? `<p class="field-label mother">Месяц рождения жены: ${MONTH_NAMES[birth.m - 1]}</p>
               <p class="hint">Из сохранённой даты рождения (${escapeHtml(fullDate(birth))}). Изменить её можно в разделе «Китайская».</p>`
            : birthField('Из даты нужен только месяц. Она же используется в разделе «Китайская».')
        }
        ${wantField()}
      </section>

      <div class="list-head"><h2>24 месяца вперёд</h2><p>по месяцу зачатия, обычный календарь</p></div>
      ${father && birth ? '' : `<p class="empty">${jpMissing()}</p>`}
      <ul class="months">${list.map(jpCard).join('')}</ul>

      ${jpHowItWorks()}`;
}

function jpHowItWorks(): string {
  return `<details class="how" id="how">
    <summary>Как это считается <span class="chevron">${icons.chevron}</span></summary>
    <div class="how-body">
      <h3>Что это за таблица</h3>
      <p>Народная таблица, известная в русскоязычном интернете как «японская». Японских первоисточников найти не удалось. Это отдельная таблица: её результат не связан с китайской, и мы их не объединяем.</p>
      <h3>Шаг 1: код пары</h3>
      <p>По первой таблице на пересечении месяца рождения жены и месяца рождения мужа находится «код пары» — число от 1 до 12. Нужны только месяцы: год и день рождения не важны.</p>
      <h3>Шаг 2: месяц зачатия</h3>
      <p>Во второй таблице для кода пары и месяца <b>зачатия</b> (обычный календарь, не месяц последней менструации) стоят две шкалы из крестиков — «мальчик» и «девочка». Чем больше крестиков с одной стороны, тем «вероятнее» этот пол по таблице.</p>
      <ul>
        <li><b>Поровну</b> — 1 : 1, таблица не отдаёт предпочтения.</li>
        <li><b>Небольшой перевес</b> — 2 или 3 отметки против одной.</li>
        <li><b>Большой перевес</b> — от 5 до 10 отметок против одной.</li>
      </ul>
      <p>Рядом всегда показано соотношение отметок из таблицы, например 10 : 1.</p>
      <h3>Откуда значения клеток</h3>
      <p>Мы сравнили опубликованные версии клетка за клеткой (5 русскоязычных сайтов и 2 упрощённые версии, в том числе англоязычную) и взяли значение по большинству. Первая таблица совпала во всех русскоязычных версиях; во второй одна версия отличалась в 9 клетках из 144 (10 крестиков вместо 9) — на результат это не влияет. Ничьих не было. <a href="https://github.com/abazaryan/darius/blob/main/docs/japanese-chart-report.md" target="_blank" rel="noopener noreferrer">Подробный отчёт</a>.</p>
      <h3>Насколько это точно</h3>
      <p>Научных проверок японской таблицы найти не удалось — доказательств её точности нет.</p>
      <p class="callout">Не пропускайте циклы ради „нужного“ месяца — это снижает шанс забеременеть.</p>
    </div>
  </details>`;
}

function howItWorks(): string {
  return `<details class="how" id="how">
    <summary>Как это считается <span class="chevron">${icons.chevron}</span></summary>
    <div class="how-body">
      <h3>Что это за таблица</h3>
      <p>Цингунбяо (Qinggongbiao, «таблица из императорского дворца») — китайская народная таблица. Она использует только два числа: условный лунный возраст матери (сюйсуй, xusui, 18–45) и лунный месяц зачатия (1–12). Данные отца не нужны.</p>
      <h3>Месяц</h3>
      <p>Берётся лунный месяц <b>даты зачатия</b> (не последней менструации). Даты лунных месяцев переведены в обычные с помощью библиотеки lunar-javascript и сверены с таблицами Гонконгской обсерватории (1960–2031, каждый день).</p>
      <h3>Високосный месяц (жуньюэ)</h3>
      <p>Иногда в лунном году 13 месяцев: один повторяется. Дни 1–15 такого месяца считаются его номером, дни 16–конец — номером следующего месяца. В ближайшие годы это високосный 5-й месяц 2028 года: 23 июня — 7 июля считаются 5-м месяцем, 8–21 июля — 6-м.</p>
      <h3>Возраст — двумя способами</h3>
      <ul>
        <li><b>A — классический (сюйсуй):</b> лунный год зачатия − лунный год рождения + 1. Лунный год начинается с китайского Нового года (конец января — середина февраля).</li>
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
    save();
    render();
    // В японском разделе после ввода даты поле заменяется строкой «Месяц рождения жены».
    (document.getElementById('birth') ?? document.getElementById('father'))?.focus({ preventScroll: true });
  } else if (t.id === 'father') {
    const v = Number(t.value);
    father = Number.isInteger(v) && v >= 1 && v <= 12 ? v : null;
    save();
    render();
    document.getElementById('father')?.focus({ preventScroll: true });
  } else if (t.name === 'section') {
    section = t.value === 'jp' ? 'jp' : 'cn';
    save();
    render();
    (document.querySelector(`input[name="section"][value="${section}"]`) as HTMLInputElement | null)?.focus({ preventScroll: true });
  } else if (t.name === 'want') {
    want = t.value as Want;
    save();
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
    if (!confirm('Удалить с этого устройства сохранённую дату рождения жены, месяц рождения мужа и выбор?')) return;
    clear();
    birth = null;
    father = null;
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

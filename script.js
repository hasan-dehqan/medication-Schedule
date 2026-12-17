'use strict';

///////////////////////////////////////
// Data
const STORAGE_KEY = 'med-schedule-v3';

const defaultMedications = [
  {
    time: '08:00',
    name: 'مایفورتیک + پردنیزولون + گلوریپا',
    dose: '۱ عدد + نصف قرص + ۱ عدد (10mg)',
    note: 'حتی در صورت عدم میل به صبحانه، ۲ لقمه نان یا بیسکویت همراه پردنیزولون میل شود. گلوریپا با ۱ لیوان آب کامل.',
    critical: false,
  },
  {
    time: '10:00',
    name: 'پروگرف (ساعت طلایی) + آملودیپین',
    dose: '۱.۵ میلی‌گرم (یک عدد ۱ + یک عدد ۰.۵) + ۱ عدد',
    note: 'دقیقاً سر ساعت با آب میل شود. بین ۹ تا ۱۱ صبح غذای سنگین ممنوع است.',
    critical: true,
  },
  {
    time: '15:00',
    name: 'مایفورتیک',
    dose: '۱ عدد (360 میلی‌گرم)',
    note: 'چه ناهار خورده باشید چه نخورده باشید، سر ساعت ۳ با یک لیوان آب میل شود. قرص جویده نشود.',
    critical: false,
  },
  {
    time: '20:00',
    name: 'مایفورتیک',
    dose: '۱ عدد (360 میلی‌گرم)',
    note: 'دوز سوم مایفورتیک با یک لیوان آب میل شود.',
    critical: false,
  },
  {
    time: '22:00',
    name: 'پروگرف (ساعت طلایی) + آملودیپین',
    dose: '۱.۵ میلی‌گرم (یک عدد ۱ + یک عدد ۰.۵) + ۱ عدد',
    note: 'دقیقاً ۱۲ ساعت بعد از دوز صبح. شکم نباید بلافاصله پر از شام باشد.',
    critical: true,
  },
];

///////////////////////////////////////
// Elements
const containerMeds = document.querySelector('#rows');
const containerEmpty = document.querySelector('#empty');

const labelDone = document.querySelector('#sDone');
const labelNext = document.querySelector('#sNext');
const labelCritical = document.querySelector('#sCrit');
const barDone = document.querySelector('#sBar');
const labelError = document.querySelector('#err');

const btnReset = document.querySelector('#resetBtn');
const btnPrint = document.querySelector('#printBtn');
const formAdd = document.querySelector('#addForm');

const inputTime = document.querySelector('#fTime');
const inputName = document.querySelector('#fName');
const inputDose = document.querySelector('#fDose');
const inputNote = document.querySelector('#fNote');
const inputCritical = document.querySelector('#fCrit');

///////////////////////////////////////
// State variables
let medications;
let doneIds;
let pendingDeleteId;

///////////////////////////////////////
// Helpers
const formatNumber = new Intl.NumberFormat('fa-IR');

const generateId = () => `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

// Everything the user types is inserted as HTML, so special characters must be escaped
const escapeHtml = str =>
  str.replace(
    /[&<>"']/g,
    ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]
  );

const sortByTime = meds => [...meds].sort((a, b) => a.time.localeCompare(b.time));

const currentTime = function () {
  const now = new Date();
  const hour = `${now.getHours()}`.padStart(2, 0);
  const min = `${now.getMinutes()}`.padStart(2, 0);
  return `${hour}:${min}`;
};

///////////////////////////////////////
// Local storage
const saveData = function () {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ medications, doneIds }));
  } catch (err) {
    console.error(err);
  }
};

const loadData = function () {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY));
  } catch (err) {
    return null;
  }
};

///////////////////////////////////////
// Display
const displayMedications = function (meds) {
  containerMeds.innerHTML = '';

  sortByTime(meds).forEach(function (med) {
    const isDone = doneIds.includes(med.id);
    const isPending = pendingDeleteId === med.id;
    const name = escapeHtml(med.name);

    const html = `
      <tr class="med-table__row ${med.critical ? 'med-table__row--critical' : ''} ${isDone ? 'med-table__row--done' : ''}" data-id="${med.id}">
        <td class="med-table__cell--check">
          <input type="checkbox" class="med-table__checkbox" aria-label="مصرف شد: ${name}" ${isDone ? 'checked' : ''}>
        </td>
        <td class="med-table__cell--time">
          <span class="med-table__time">${med.time}</span>
          ${med.critical ? '<span class="med-table__badge">ساعت حیاتی</span>' : ''}
        </td>
        <td class="med-table__cell--name"><span class="med-table__name">${name}</span></td>
        <td class="med-table__cell--dose" data-label="دوز"><span class="med-table__dose">${escapeHtml(med.dose) || '—'}</span></td>
        <td class="med-table__cell--note" data-label="توصیه"><span class="med-table__note">${escapeHtml(med.note) || '—'}</span></td>
        <td class="med-table__cell--del">
          ${
            isPending
              ? `<div class="med-table__confirm">
                   <button type="button" class="med-table__btn med-table__btn--yes">حذف شود</button>
                   <button type="button" class="med-table__btn med-table__btn--no">انصراف</button>
                 </div>`
              : `<button type="button" class="med-table__btn med-table__btn--del" aria-label="حذف ${name}">حذف</button>`
          }
        </td>
      </tr>
    `;

    containerMeds.insertAdjacentHTML('beforeend', html);
  });

  containerEmpty.hidden = meds.length > 0;
};

const calcNextDose = function (meds) {
  const pending = sortByTime(meds).filter(med => !doneIds.includes(med.id));
  if (pending.length === 0) return meds.length ? 'همه مصرف شد' : '—';

  // First pending dose that is still ahead today, otherwise the earliest pending one
  const next = pending.find(med => med.time >= currentTime()) ?? pending[0];
  return next.time;
};

const displaySummary = function (meds) {
  const total = meds.length;
  const done = meds.filter(med => doneIds.includes(med.id)).length;
  const critical = meds.filter(med => med.critical).length;

  labelDone.textContent = total ? `${formatNumber.format(done)} از ${formatNumber.format(total)}` : '—';
  barDone.style.width = total ? `${(done / total) * 100}%` : '0';
  labelNext.textContent = calcNextDose(meds);
  labelCritical.textContent = formatNumber.format(critical);
};

const updateUI = function () {
  displayMedications(medications);
  displaySummary(medications);
  saveData();
};

///////////////////////////////////////
// Event handlers

// Add medication
formAdd.addEventListener('submit', function (e) {
  e.preventDefault();

  const time = inputTime.value;
  const name = inputName.value.trim();

  if (!time || !name) {
    labelError.textContent = 'ساعت مصرف و نام دارو را وارد کنید.';
    (time ? inputName : inputTime).focus();
    return;
  }

  medications.push({
    id: generateId(),
    time,
    name,
    dose: inputDose.value.trim(),
    note: inputNote.value.trim(),
    critical: inputCritical.checked,
  });

  labelError.textContent = '';
  formAdd.reset();
  inputTime.focus();
  updateUI();
});

// Tick a medication (event delegation)
containerMeds.addEventListener('change', function (e) {
  const checkbox = e.target.closest('.med-table__checkbox');
  if (!checkbox) return;

  const { id } = checkbox.closest('tr').dataset;

  doneIds = checkbox.checked ? [...doneIds, id] : doneIds.filter(doneId => doneId !== id);
  updateUI();
});

// Delete a medication, with a confirm step inside the row (event delegation)
containerMeds.addEventListener('click', function (e) {
  const btn = e.target.closest('button');
  if (!btn) return;

  const { id } = btn.closest('tr').dataset;

  if (btn.classList.contains('med-table__btn--del')) pendingDeleteId = id;

  if (btn.classList.contains('med-table__btn--no')) pendingDeleteId = null;

  if (btn.classList.contains('med-table__btn--yes')) {
    const index = medications.findIndex(med => med.id === id);
    medications.splice(index, 1);
    doneIds = doneIds.filter(doneId => doneId !== id);
    pendingDeleteId = null;
  }

  updateUI();
});

// Start a new day
btnReset.addEventListener('click', function () {
  doneIds = [];
  updateUI();
});

btnPrint.addEventListener('click', () => window.print());

///////////////////////////////////////
// Initialization
const init = function () {
  const data = loadData();

  medications = data?.medications ?? defaultMedications.map(med => ({ ...med, id: generateId() }));
  doneIds = data?.doneIds ?? [];
  pendingDeleteId = null;

  updateUI();

  // Keep "next dose" fresh while the page stays open
  setInterval(() => displaySummary(medications), 60 * 1000);
};
init();

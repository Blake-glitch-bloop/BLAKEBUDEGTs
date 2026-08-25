const STORAGE_KEY = 'pocketPlanDataV1';
const $ = (selector) => document.querySelector(selector);
const money = (value) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(Number(value) || 0);

const today = new Date();
const futureDate = (days) => { const d = new Date(today); d.setDate(d.getDate() + days); return d.toISOString().slice(0, 10); };
const defaultData = { goal: null, weeklyEarned: 0, spending: [], renewals: [], owes: [], sound: true };
let data = loadData();

function loadData() {
  try { return { ...defaultData, ...JSON.parse(localStorage.getItem(STORAGE_KEY)) }; }
  catch { return { ...defaultData }; }
}
function saveData() { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }
function escapeHTML(value) { const el = document.createElement('span'); el.textContent = value; return el.innerHTML; }
function playSuccess() {
  if (!data.sound) return;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  const ctx = new AudioContext();
  [392, 523.25, 659.25, 783.99].forEach((frequency, index) => {
    const osc = ctx.createOscillator(); const gain = ctx.createGain();
    osc.type = index === 3 ? 'triangle' : 'sine'; osc.frequency.value = frequency;
    gain.gain.setValueAtTime(.0001, ctx.currentTime + index * .09);
    gain.gain.exponentialRampToValueAtTime(.13, ctx.currentTime + index * .09 + .015);
    gain.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + index * .09 + .16);
    osc.connect(gain).connect(ctx.destination); osc.start(ctx.currentTime + index * .09); osc.stop(ctx.currentTime + index * .09 + .18);
  });
}
function showToast(message) { const toast = $('#toast'); toast.textContent = message; toast.classList.add('show'); clearTimeout(showToast.timer); showToast.timer = setTimeout(() => toast.classList.remove('show'), 2200); }

function renderGoal() {
  const hasGoal = Boolean(data.goal);
  $('#dashboard').hidden = !hasGoal;
  if (!hasGoal) return;
  const target = Number(data.goal.target); const saved = Number(data.goal.saved);
  const percent = Math.min(100, Math.round((saved / target) * 100));
  $('#displayGoal').textContent = data.goal.name; $('#displaySaved').textContent = money(saved); $('#displayTarget').textContent = money(target);
  $('#percentText').textContent = percent + '%'; $('#wideProgress').style.width = percent + '%';
  $('#goalRing').style.background = `conic-gradient(var(--orange) ${percent}%, #eee9dd ${percent}%)`;
  $('#goalMessage').textContent = percent >= 100 ? 'You did it! Goal crushed! 🥳' : percent >= 75 ? 'So close—you’ve got this!' : percent >= 40 ? 'Look at that progress go!' : 'Every little bit moves you closer.';
  renderLists();
}
function daysUntil(dateString) { const date = new Date(dateString + 'T12:00:00'); const base = new Date(); base.setHours(12,0,0,0); return Math.ceil((date - base) / 86400000); }
function renderLists() {
  const spentThisWeek = data.spending.reduce((total, item) => total + Number(item.amount), 0);
  const goalTarget = data.goal ? Number(data.goal.target) : 0;
  const goalMoney = data.goal ? Number(data.goal.saved) : 0;
  const moneyPercent = goalTarget > 0 ? Math.min(100, Math.max(0, Math.round((goalMoney / goalTarget) * 100))) : 0;
  const leftPercent = 100 - moneyPercent;
  $('#weeklyAvailable').textContent = money(data.goal ? data.goal.saved : 0);
  $('#weeklyEarned').textContent = money(data.weeklyEarned || 0);
  $('#weeklySpent').textContent = money(spentThisWeek);
  $('#moneyPercent').textContent = moneyPercent + '%';
  $('#leftPercent').textContent = leftPercent + '%';
  $('#weeklyPie').style.background = `conic-gradient(var(--mint) 0 ${moneyPercent}%, #78b9ed ${moneyPercent}% 100%)`;
  $('#weeklyPie').setAttribute('aria-label', `Goal money chart: ${moneyPercent} percent money and ${leftPercent} percent left`);
  $('#spendingList').innerHTML = data.spending.length ? data.spending.map((item, i) => `<li class="list-item"><div class="list-item-main"><strong>${escapeHTML(item.name)}</strong><span>This week</span></div><span class="item-amount">${money(item.amount)}</span><button class="delete-item" data-list="spending" data-index="${i}" aria-label="Delete ${escapeHTML(item.name)}">×</button></li>`).join('') : '<li class="empty-item">Nothing added yet. Nice and tidy!</li>';
  const sortedRenewals = data.renewals.map((item, index) => ({...item,index})).sort((a,b) => a.date.localeCompare(b.date));
  $('#renewalList').innerHTML = sortedRenewals.length ? sortedRenewals.map(item => { const days = daysUntil(item.date); const when = days < 0 ? 'Past due' : days === 0 ? 'Today!' : days === 1 ? 'Tomorrow' : `In ${days} days`; return `<li class="list-item"><div class="list-item-main"><strong>${escapeHTML(item.name)}</strong><span>${when}</span></div><button class="delete-item" data-list="renewals" data-index="${item.index}" aria-label="Delete ${escapeHTML(item.name)}">×</button></li>`; }).join('') : '<li class="empty-item">No surprise charges here.</li>';
  $('#oweList').innerHTML = data.owes.length ? data.owes.map((item, i) => `<li class="list-item ${item.done ? 'done' : ''}"><input class="check-item" data-index="${i}" type="checkbox" ${item.done ? 'checked' : ''} aria-label="Mark ${escapeHTML(item.name)} handled"><div class="list-item-main"><strong>${escapeHTML(item.name)}</strong><span>${item.done ? 'Handled ✓' : 'Still to do'}</span></div><span class="item-amount">${money(item.amount)}</span><button class="delete-item" data-list="owes" data-index="${i}" aria-label="Delete ${escapeHTML(item.name)}">×</button></li>`).join('') : '<li class="empty-item">You don’t owe anything. Woohoo!</li>';
}

$('#startBudget').addEventListener('click', () => { $('#budgetSection').scrollIntoView({ behavior:'smooth' }); setTimeout(() => $('#goalName').focus(), 500); });
$('#budgetForm').addEventListener('submit', (event) => {
  event.preventDefault(); const target = Number($('#goalAmount').value); const saved = Number($('#savedAmount').value || 0);
  if (saved > target) { showToast('Saved amount can’t be bigger than the goal yet.'); return; }
  data.goal = { name: $('#goalName').value.trim(), target, saved }; saveData(); renderGoal(); playSuccess(); showToast('🎉 Budget created! Let’s go!');
  $('#dashboard').scrollIntoView({ behavior:'smooth' });
});
$('#editBudget').addEventListener('click', () => { $('#goalName').value = data.goal.name; $('#goalAmount').value = data.goal.target; $('#savedAmount').value = data.goal.saved; $('#budgetSection').scrollIntoView({behavior:'smooth'}); });
$('#savingForm').addEventListener('submit', (event) => { event.preventDefault(); data.goal.saved = Math.min(Number(data.goal.target), Number(data.goal.saved) + Number($('#savingAmount').value)); $('#savingAmount').value=''; saveData(); renderGoal(); playSuccess(); showToast('Savings added—nice move! ⭐'); });

function addItem(formId, list, itemFactory, message) { $(formId).addEventListener('submit', (event) => { event.preventDefault(); data[list].push(itemFactory()); event.target.reset(); saveData(); renderLists(); showToast(message); }); }
$('#earningsForm').addEventListener('submit', (event) => {
  event.preventDefault();
  const amount = Number($('#earningsAmount').value);
  data.weeklyEarned = Number(data.weeklyEarned || 0) + amount;
  data.goal.saved = Number(data.goal.saved) + amount;
  event.target.reset(); saveData(); renderGoal(); playSuccess(); showToast('Money added to your savings! ⭐');
});
$('#spendingForm').addEventListener('submit', (event) => {
  event.preventDefault();
  const amount = Number($('#spendingAmount').value);
  if (amount > Number(data.goal.saved)) { showToast('You do not have enough money saved for that.'); return; }
  data.spending.push({name:$('#spendingName').value.trim(), amount});
  data.goal.saved = Math.max(0, Number(data.goal.saved) - amount);
  event.target.reset(); saveData(); renderGoal(); showToast(`${money(amount)} removed from your savings.`);
});
addItem('#renewalForm','renewals',() => ({name:$('#renewalName').value.trim(),date:$('#renewalDate').value}),'Reminder added—no surprises!');
addItem('#oweForm','owes',() => ({name:$('#oweName').value.trim(),amount:Number($('#oweAmount').value),done:false}),'Added to your checklist.');

$('#newWeekButton').addEventListener('click', () => {
  data.weeklyEarned = 0; data.spending = []; saveData(); renderLists(); showToast('Fresh week started! Your savings stay safe.');
});

$('#dashboard').addEventListener('click', (event) => {
  const button = event.target.closest('.delete-item'); if (!button) return;
  const list = button.dataset.list; const index = Number(button.dataset.index); const removed = data[list][index];
  data[list].splice(index, 1);
  if (list === 'spending' && removed) data.goal.saved = Number(data.goal.saved) + Number(removed.amount);
  saveData(); renderGoal();
});
$('#dashboard').addEventListener('change', (event) => { if (!event.target.matches('.check-item')) return; data.owes[Number(event.target.dataset.index)].done = event.target.checked; saveData(); renderLists(); if (event.target.checked) { playSuccess(); showToast('Handled! One less thing to remember.'); } });
$('#soundToggle').addEventListener('click', () => { data.sound = !data.sound; $('#soundToggle').textContent = data.sound ? '🔊 Sounds on' : '🔇 Sounds off'; $('#soundToggle').setAttribute('aria-pressed', String(data.sound)); saveData(); if (data.sound) playSuccess(); });

$('#renewalDate').min = futureDate(0); $('#renewalDate').value = futureDate(7);
$('#soundToggle').textContent = data.sound ? '🔊 Sounds on' : '🔇 Sounds off'; $('#soundToggle').setAttribute('aria-pressed', String(data.sound));
if (data.goal) { $('#goalName').value=data.goal.name; $('#goalAmount').value=data.goal.target; $('#savedAmount').value=data.goal.saved; }
renderGoal();

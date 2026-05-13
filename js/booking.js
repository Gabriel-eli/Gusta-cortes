// booking.js
App.servicosCache = {};
App.barbersCache = {};
App.precosCache = {};
App.aptsGlobal = {};
App.blkGlobal = {};
App.selBarber = null;
App.selDate = null;
App.selDayIdx = null;
App.selTime = null;
App.pendingBooking = null;
App.calYear = new Date().getFullYear();
App.calMonth = new Date().getMonth();

App.loadServicesForClient = async function() {
    const s = await db.ref('servicos').once('value');
    App.servicosCache = s.val() || {};
    App.precosCache = {};
    Object.values(App.servicosCache).forEach(s => { App.precosCache[s.nome] = s.preco || 0; });
    App.renderServicesGrid();
    App.populateSvcDropdown();
};
App.renderServicesGrid = function() {
    const g = document.getElementById('servicesGrid'); if (!g) return;
    const sv = Object.values(App.servicosCache);
    if (!sv.length) { g.innerHTML = '<div class="svc-card"><p>Carregando...</p></div>'; return; }
    g.innerHTML = sv.map((s, i) => `<div class="svc-card reveal${i>0?' d'+i:''}"><span class="svc-icon">${s.icone||'✂️'}</span><div class="svc-name">${s.nome}</div><p class="svc-desc">${s.descricao||''}</p><div class="svc-price">R$ ${s.preco}</div><div class="svc-dur">~${s.duracao||'?'}</div></div>`).join('');
    document.querySelectorAll('#servicesGrid .reveal').forEach(el => App.rObs.observe(el));
};
App.populateSvcDropdown = function() {
    const s = document.getElementById('svcC'); if (!s) return;
    s.innerHTML = Object.values(App.servicosCache).map(s => `<option value="${s.nome}">${s.nome} — R$${s.preco}</option>`).join('');
};
App.loadBarbersForClient = async function() {
    const s = await db.ref('barbers').once('value');
    App.barbersCache = s.val() || {};
    App.renderBarbersGrid(); App.renderBarberPicker();
};
App.renderBarbersGrid = function() {
    const g = document.getElementById('barbersGrid'); if (!g) return;
    const bs = Object.values(App.barbersCache); if (!bs.length) return;
    g.innerHTML = bs.map((b, i) => `<div class="barber-card reveal${i>0?' d'+i:''}"><div class="barber-img"><span class="barber-av">${b.inicial||b.nome[0]}</span><div class="barber-overlay"></div>${b.chefe?'<span class="barber-badge">👑 Chefe</span>':''}</div><div class="barber-info"><div class="barber-name">${b.nome}</div><div class="barber-role">${b.role||'Barber'}</div><div class="barber-stars">★★★★★</div><div class="barber-rating">5.0 avaliações</div></div></div>`).join('');
    document.querySelectorAll('#barbersGrid .reveal').forEach(el => App.rObs.observe(el));
};
App.renderBarberPicker = function() {
    const picker = document.getElementById('barberPicker'); if (!picker) return;
    const bs = Object.entries(App.barbersCache);
    if (!bs.length) { picker.innerHTML = '<div class="booking-hint">Nenhum barbeiro disponível</div>'; return; }
    picker.innerHTML = bs.map(([key, b]) => `
        <div class="bp-pick" onclick="App.selectBookingBarber(this,'${b.nome}')">
            <div class="bp-pick-av">${b.inicial||b.nome[0]}</div>
            <div class="bp-pick-name">${b.nome}</div>
        </div>`).join('');
};
App.selectBookingBarber = function(el, barberName) {
    document.querySelectorAll('.bp-pick').forEach(x => x.classList.remove('sel'));
    el.classList.add('sel');
    App.selBarber = barberName;
    App.selDate = null;
    App.selTime = null;
    document.getElementById('bookingDateTimeSection').style.display = 'block';
    document.getElementById('bookingFormSection').style.display = 'none';
    document.getElementById('bookingHint').style.display = 'none';
    document.getElementById('timeLbl').style.display = 'none';
    document.getElementById('timeGrid').innerHTML = '';
    App.renderCalendar();
};

// Calendário
const MONTHS = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const DAYS_SHORT = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];

App.calPrevMonth = function() {
    const now = new Date();
    if (App.calYear === now.getFullYear() && App.calMonth === now.getMonth()) return;
    App.calMonth--;
    if (App.calMonth < 0) { App.calMonth = 11; App.calYear--; }
    App.renderCalendar();
    App.selDate = null; App.selTime = null;
    document.getElementById('bookingFormSection').style.display = 'none';
    document.getElementById('timeGrid').innerHTML = '';
    document.getElementById('timeLbl').style.display = 'none';
};
App.calNextMonth = function() {
    const limit = new Date(); limit.setMonth(limit.getMonth()+3);
    const nxt = new Date(App.calYear, App.calMonth+1, 1);
    if (nxt > limit) return;
    App.calMonth++;
    if (App.calMonth > 11) { App.calMonth = 0; App.calYear++; }
    App.renderCalendar();
    App.selDate = null; App.selTime = null;
    document.getElementById('bookingFormSection').style.display = 'none';
    document.getElementById('timeGrid').innerHTML = '';
    document.getElementById('timeLbl').style.display = 'none';
};
App.renderCalendar = function() {
    document.getElementById('calTitle').textContent = `${MONTHS[App.calMonth]} ${App.calYear}`;
    const today = new Date(); today.setHours(0,0,0,0);
    const firstDay = new Date(App.calYear, App.calMonth, 1).getDay();
    const daysInMonth = new Date(App.calYear, App.calMonth+1, 0).getDate();
    document.getElementById('calPrev').disabled = (App.calYear === today.getFullYear() && App.calMonth === today.getMonth());
    let html = DAYS_SHORT.map(d => `<div class="cal-dh">${d}</div>`).join('');
    for (let i = 0; i < firstDay; i++) html += `<div class="cal-d cal-empty"></div>`;
    for (let d = 1; d <= daysInMonth; d++) {
        const date = new Date(App.calYear, App.calMonth, d);
        const iso = App.toISODate(date);
        const isPast = date < today;
        const isSel = iso === App.selDate;
        const isToday = date.getTime() === today.getTime();
        let cls = 'cal-d';
        if (isPast) cls += ' cal-dis';
        else if (isSel) cls += ' cal-sel';
        else if (isToday) cls += ' cal-today';
        const onclick = isPast ? '' : `onclick="App.selectCalDay('${iso}',${date.getDay()})"`;
        html += `<div class="${cls}" ${onclick}>${d}</div>`;
    }
    document.getElementById('calGrid').innerHTML = html;
};
App.selectCalDay = function(iso, dayOfWeek) {
    App.selDate = iso;
    App.selDayIdx = dayOfWeek;
    App.selTime = null;
    App.renderCalendar();
    App.renderTimes();
    document.getElementById('timeLbl').style.display = 'block';
    document.getElementById('bookingFormSection').style.display = 'none';
};
App.renderTimes = function() {
    const grid = document.getElementById('timeGrid');
    if (!grid || !App.selDate || !App.selBarber) return;
    grid.innerHTML = '';
    const dayI = App.selDayIdx ?? new Date().getDay();
    const end = dayI === 0 ? 12 : 22;
    let hasSlots = false;
    for (let h = 7; h < end; h++) {
        ['00','30'].forEach(m => {
            if (dayI === 0 && h === 11 && m === '30') return;
            const hf = `${String(h).padStart(2,'0')}:${m}`;
            const aptKey = `${App.selBarber}_${App.selDate}_${hf.replace(':','-')}`;
            const ocApt = !!App.aptsGlobal[aptKey];
            const ocBlk = Object.values(App.blkGlobal).some(b => {
                if (b.barbeiro !== App.selBarber || b.data !== App.selDate) return false;
                return b.hora === 'dia_todo' || b.hora === hf;
            });
            const el = document.createElement('div');
            el.className = 'ts' + (ocApt || ocBlk ? ' occ' : '') + (App.selTime === hf ? ' sel' : '');
            el.textContent = hf;
            if (!ocApt && !ocBlk) {
                el.addEventListener('click', () => {
                    App.selTime = hf;
                    document.querySelectorAll('.ts').forEach(s => s.classList.remove('sel'));
                    el.classList.add('sel');
                    document.getElementById('bookingFormSection').style.display = 'block';
                });
                hasSlots = true;
            }
            grid.appendChild(el);
        });
    }
    if (!hasSlots && grid.children.length === 0) {
        grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;color:var(--muted);font-size:0.75rem;padding:14px;">Nenhum horário disponível neste dia</div>';
    }
};
App.submitAg = function(e) {
    e.preventDefault();
    if (!App.selBarber) { App.toast('Selecione um barbeiro primeiro','err'); return; }
    if (!App.selDate) { App.toast('Selecione uma data','err'); return; }
    if (!App.selTime) { App.toast('Selecione um horário','err'); return; }
    const nome = document.getElementById('nomeC').value.trim();
    const svc = document.getElementById('svcC').value;
    const id = `${App.selBarber}_${App.selDate}_${App.selTime.replace(':','-')}`;
    const cli = App.getSC();
    if (!cli) {
        App.pendingBooking = { barber: App.selBarber, nome, svc, date: App.selDate, time: App.selTime, id };
        App.showV('vLogin'); App.openM('mCliente');
        App.toast('Faça login para confirmar','');
        return;
    }
    db.ref('agendamentos/'+id).set({
        cliente: nome, servico: svc, barbeiro: App.selBarber,
        data: App.selDate, hora: App.selTime, emailCliente: cli.email,
        criadoEm: new Date().toISOString(), concluido: false
    })
    .then(() => {
        App.toast('Agendamento confirmado! ✓','ok');
        document.getElementById('nomeC').value = '';
        App.selTime = null; App.selDate = null;
        document.querySelectorAll('.ts').forEach(s => s.classList.remove('sel'));
        document.getElementById('bookingFormSection').style.display = 'none';
        App.renderCalendar();
        document.getElementById('timeGrid').innerHTML = '';
        document.getElementById('timeLbl').style.display = 'none';
    })
    .catch(err => App.toast('Erro: '+err.message,'err'));
};

// Listeners Firebase
db.ref('agendamentos').on('value', s => {
    App.aptsGlobal = s.val() || {};
    if (App.selDate) App.renderTimes();
});
db.ref('bloqueios').on('value', s => {
    App.blkGlobal = s.val() || {};
    if (App.selDate) App.renderTimes();
});
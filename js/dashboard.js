// dashboard.js – KPIs, gráficos e histórico
window.App = window.App || {};

App.currentFatPeriod = 'mes';

App.switchFatPeriod = function(btn, period) {
    document.querySelectorAll('.fat-btn').forEach(b => b.classList.remove('on'));
    btn.classList.add('on');
    App.currentFatPeriod = period;
    App.calcBPStats(period);
};

App.calcBPStats = async function(period) {
    const snap = await db.ref('agendamentos').once('value');
    const todos = Object.values(snap.val() || {});
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const svcSnap = await db.ref('servicos').once('value');
    const svcs = svcSnap.val() || {};
    App.precosCache = {};
    Object.values(svcs).forEach(s => { App.precosCache[s.nome] = s.preco || 0; });

    const filtered = todos.filter(a => {
        const d = App.parseISO(a.data);
        d.setHours(0, 0, 0, 0);
        if (period === 'dia') return d.getTime() === hoje.getTime();
        if (period === 'semana') {
            const df = (d - hoje) / 864e5;
            return df >= 0 && df < 7;
        }
        if (period === 'mes') return d.getMonth() === hoje.getMonth() && d.getFullYear() === hoje.getFullYear();
        return true;
    });

    const count = filtered.length;
    const fat = filtered.reduce((acc, a) => acc + (App.precosCache[a.servico] || 0), 0);
    const ticket = count > 0 ? (fat / count) : 0;
    const svcCounts = {};
    filtered.forEach(a => { svcCounts[a.servico] = (svcCounts[a.servico] || 0) + 1; });
    let topSvc = '—',
        topMax = 0;
    Object.entries(svcCounts).forEach(([k, v]) => { if (v > topMax) { topMax = v;
            topSvc = k; } });
    const pl = period === 'dia' ? '(Hoje)' : period === 'semana' ? '(Semana)' : '(Mês)';

    document.getElementById('bpKAgend').textContent = count;
    document.getElementById('bpKLbl').textContent = 'Agendamentos ' + pl;
    document.getElementById('bpKFat').textContent = 'R$' + fat;
    document.getElementById('bpKFatLbl').textContent = 'Faturamento ' + pl;
    document.getElementById('bpKTicket').textContent = 'R$' + ticket.toFixed(0);
    document.getElementById('bpKTop').textContent = topSvc;

    const sorted = [...filtered].sort((a, b) => a.data.localeCompare(b.data) || a.hora.localeCompare(b.hora));
    const el = document.getElementById('bpAllApts');
    if (el) {
        if (!sorted.length) el.innerHTML = '<div class="empty"><div class="empty-ic">📅</div>Nenhum agendamento neste período</div>';
        else el.innerHTML = sorted.map(a =>
            `<div class="apt${a.concluido ? ' concluido' : ''}"><div class="at">${a.hora}</div><div class="ac"><strong>${a.cliente}</strong><span>${App.fmtDisplay(a.data)} · ${a.servico}</span></div><span class="${a.concluido ? 'ab-done' : 'ab'}">${a.concluido ? '✓ Concluído' : a.barbeiro}</span></div>`
        ).join('');
    }
    App.buildCharts(todos, hoje);
};

App.buildCharts = function(todosArr, hoje) {
    if (window._bpCS) { window._bpCS.destroy();
        window._bpCS = null; }
    if (window._bpCM) { window._bpCM.destroy();
        window._bpCM = null; }

    const diasNm = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    const labels = [],
        counts = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date(hoje);
        d.setDate(hoje.getDate() - i);
        labels.push(diasNm[d.getDay()] + ' ' + d.getDate());
        counts.push(0);
    }
    todosArr.forEach(a => {
        const d = App.parseISO(a.data);
        d.setHours(0, 0, 0, 0);
        const diff = Math.round((hoje - d) / 864e5);
        if (diff >= 0 && diff < 7) {
            const pos = 6 - diff;
            if (pos >= 0 && pos < 7) counts[pos]++;
        }
    });

    const ctxS = document.getElementById('bpChartSemana');
    if (ctxS) {
        window._bpCS = new Chart(ctxS, {
            type: 'bar',
            data: {
                labels,
                datasets: [{
                    data: counts,
                    backgroundColor: 'rgba(201,168,76,0.6)',
                    borderColor: 'rgba(201,168,76,1)',
                    borderWidth: 1,
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    y: { beginAtZero: true, ticks: { color: '#888', stepSize: 1 }, grid: { color: 'rgba(255,255,255,0.04)' } },
                    x: { ticks: { color: '#888', font: { size: 10 } }, grid: { display: false } }
                }
            }
        });
    }

    const dn = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0).getDate();
    const cm = new Array(dn).fill(0);
    todosArr.forEach(a => {
        const d = App.parseISO(a.data);
        if (d.getMonth() === hoje.getMonth() && d.getFullYear() === hoje.getFullYear()) cm[d.getDate() - 1]++;
    });
    const ctxM = document.getElementById('bpChartMes');
    if (ctxM) {
        window._bpCM = new Chart(ctxM, {
            type: 'line',
            data: {
                labels: Array.from({ length: dn }, (_, i) => (i + 1) + '/' + (hoje.getMonth() + 1)),
                datasets: [{
                    data: cm,
                    borderColor: 'rgba(201,168,76,1)',
                    backgroundColor: 'rgba(201,168,76,0.08)',
                    fill: true,
                    tension: 0.4,
                    pointRadius: 3,
                    pointBackgroundColor: 'rgba(201,168,76,1)',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    y: { beginAtZero: true, ticks: { color: '#888', stepSize: 1 }, grid: { color: 'rgba(255,255,255,0.04)' } },
                    x: { ticks: { color: '#888', font: { size: 9 }, maxTicksLimit: 15 }, grid: { display: false } }
                }
            }
        });
    }
};

App.clearAllData = async function() {
    if (!confirm('⚠️ Apagar TODOS os agendamentos? Irreversível!')) return;
    if (!confirm('Confirme: todos os dados serão perdidos.')) return;
    try {
        await db.ref('agendamentos').remove();
        App.toast('Dados removidos ✓', 'ok');
        App.calcBPStats(App.currentFatPeriod || 'mes');
    } catch (e) { App.toast('Erro: ' + e.message, 'err'); }
};

App.loadHistDropdowns = function() {
    const hb = document.getElementById('histBarber');
    const hs = document.getElementById('histSvc');
    if (hb) hb.innerHTML = '<option value="todos">Todos</option>' + Object.values(App.barbersCache).map(b => `<option value="${b.nome}">${b.nome}</option>`).join('');
    if (hs) hs.innerHTML = '<option value="todos">Todos</option>' + Object.values(App.servicosCache).map(s => `<option value="${s.nome}">${s.nome}</option>`).join('');
    const hoje = new Date();
    document.getElementById('histInicio').value = App.toISODate(new Date(hoje.getFullYear(), hoje.getMonth(), 1));
    document.getElementById('histFim').value = App.toISODate(new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0));
};

App.loadHistorico = async function() {
    const snap = await db.ref('agendamentos').once('value');
    const todos = Object.values(snap.val() || {});
    const ini = document.getElementById('histInicio').value;
    const fim = document.getElementById('histFim').value;
    const bf = document.getElementById('histBarber').value;
    const sf = document.getElementById('histSvc').value;
    const svcSnap = await db.ref('servicos').once('value');
    const svcs = svcSnap.val() || {};
    App.precosCache = {};
    Object.values(svcs).forEach(s => { App.precosCache[s.nome] = s.preco || 0; });

    let filtered = todos.filter(a => a.concluido === true);
    if (ini) filtered = filtered.filter(a => a.data >= ini);
    if (fim) filtered = filtered.filter(a => a.data <= fim);
    if (bf !== 'todos') filtered = filtered.filter(a => a.barbeiro === bf);
    if (sf !== 'todos') filtered = filtered.filter(a => a.servico === sf);
    filtered.sort((a, b) => b.data.localeCompare(a.data) || b.hora.localeCompare(a.hora));

    const total = filtered.length;
    const fatTotal = filtered.reduce((acc, a) => acc + (App.precosCache[a.servico] || 0), 0);
    const ticket = total > 0 ? (fatTotal / total) : 0;
    const bs = new Set(filtered.map(a => a.barbeiro));

    document.getElementById('histSummary').innerHTML = `
        <div class="sum-item"><div class="sum-val">${total}</div><div class="sum-lbl">Cortes Concluídos</div></div>
        <div class="sum-item"><div class="sum-val">R$${fatTotal}</div><div class="sum-lbl">Faturamento Total</div></div>
        <div class="sum-item"><div class="sum-val">R$${ticket.toFixed(0)}</div><div class="sum-lbl">Ticket Médio</div></div>
        <div class="sum-item"><div class="sum-val">${bs.size}</div><div class="sum-lbl">Barbeiros Ativos</div></div>`;

    if (!filtered.length) {
        document.getElementById('histContent').innerHTML = '<div class="empty"><div class="empty-ic">📜</div>Nenhum corte concluído neste período.</div>';
        return;
    }

    const grupos = {};
    filtered.forEach(a => { if (!grupos[a.data]) grupos[a.data] = [];
        grupos[a.data].push(a); });
    let html = '';
    Object.keys(grupos).sort((a, b) => b.localeCompare(a)).forEach(data => {
        const items = grupos[data];
        const subtotal = items.reduce((acc, a) => acc + (App.precosCache[a.servico] || 0), 0);
        html += `<div class="hist-group"><div class="hist-group-header"><span>📅 ${App.fmtDisplay(data)} · ${items.length} corte(s)</span><span class="group-total">R$ ${subtotal}</span></div>`;
        items.sort((a, b) => a.hora.localeCompare(b.hora)).forEach(a => {
            html += `<div class="hist-item"><div class="hist-time">${a.hora}</div><div><div class="hist-client">${a.cliente}</div><div class="hist-svc">${a.servico}</div></div><div class="hist-barber">${a.barbeiro}</div><div class="hist-valor">R$ ${App.precosCache[a.servico] || 0}</div></div>`;
        });
        html += '</div>';
    });
    document.getElementById('histContent').innerHTML = html;
};
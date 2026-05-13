// barber-portal.js – funções do painel do barbeiro
window.App = window.App || {};

// Altura dinâmica do header para sticky tabs
App.updateHeaderHeight = function() {
    const h = document.getElementById('bpHeader');
    if (h) {
        const hh = h.offsetHeight;
        document.documentElement.style.setProperty('--header-h', hh + 'px');
    }
};
window.addEventListener('resize', App.updateHeaderHeight);

// Abas
App.switchBPTab = function(btn, tab) {
    document.querySelectorAll('.bp-tab').forEach(t => t.classList.remove('on'));
    btn.classList.add('on');
    ['agenda','bloq','equipe','servs','stats','historico'].forEach(t => {
        const el = document.getElementById('bp-tab-' + t);
        if (el) el.style.display = t === tab ? 'block' : 'none';
    });
    const bd = App.getBarberSession();
    if (tab === 'agenda') App.loadBPAgenda(App.currentAgendaPeriod || 'dia');
    if (tab === 'bloq' && bd?.chefe) {
        App.populateBloqBarberSelect();
        App.loadBPBloqueisos();
        App.loadEquipeBloqueios();
    }
    if (tab === 'equipe' && bd?.chefe) App.loadBPEquipe();
    if (tab === 'servs' && bd?.chefe) App.loadBPServicos();
    if (tab === 'stats' && bd?.chefe) App.calcBPStats(App.currentFatPeriod || 'mes');
    if (tab === 'historico' && bd?.chefe) {
        App.loadHistDropdowns();
        App.loadHistorico();
    }
};

App.switchPeriodBP = function(btn, p) {
    document.querySelectorAll('#bp-tab-agenda .pbtn').forEach(b => b.classList.remove('on'));
    btn.classList.add('on');
    App.currentAgendaPeriod = p;
    App.loadBPAgenda(p);
};

// Agenda
App.loadBPAgenda = async function(period) {
    const snap = await db.ref('agendamentos').once('value');
    const todos = snap.val() || {};
    const bData = App.getBarberSession();
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const fil = Object.entries(todos).filter(([key, a]) => {
        if (a.barbeiro !== bData.nome) return false;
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
    fil.sort(([, a], [, z]) => {
        const dA = a.concluido ? 1 : 0,
            dZ = z.concluido ? 1 : 0;
        if (dA !== dZ) return dA - dZ;
        return a.data.localeCompare(z.data) || a.hora.localeCompare(z.hora);
    });
    const el = document.getElementById('bpAgendaList');
    if (!fil.length) {
        el.innerHTML = '<div class="empty"><div class="empty-ic">📅</div>Nenhum agendamento neste período</div>';
        return;
    }
    el.innerHTML = fil.map(([key, a]) => {
        const isDone = !!a.concluido;
        const statusEl = isDone ?
            `<span class="ab-done">✓ Concluído</span>` :
            `<button class="btn-concluir" onclick="App.concluirCorte('${key}')">✂ Concluir</button>`;
        return `<div class="apt${isDone ? ' concluido' : ''}"><div class="at">${a.hora}</div><div class="ac"><strong>${a.cliente}</strong><span>${App.fmtDisplay(a.data)} · ${a.servico}</span></div>${statusEl}</div>`;
    }).join('');
};

App.concluirCorte = async function(aptKey) {
    try {
        await db.ref('agendamentos/' + aptKey).update({ concluido: true, concluidoEm: new Date().toISOString() });
        App.toast('Corte concluído! ✓', 'ok');
        App.loadBPAgenda(App.currentAgendaPeriod || 'dia');
    } catch (e) {
        App.toast('Erro ao concluir: ' + e.message, 'err');
    }
};

// Bloqueios
App.populateBloqBarberSelect = function() {
    const bd = App.getBarberSession();
    const sel = document.getElementById('bpBlkBarber');
    if (!sel) return;
    sel.innerHTML = Object.entries(App.barbersCache).map(([key, b]) =>
        `<option value="${b.nome}"${b.nome === bd.nome ? ' selected' : ''}>${b.nome}${b.nome === bd.nome ? ' (Você)' : ''}</option>`
    ).join('');
};

App.populateBPBlkTime = function() {
    const s = document.getElementById('bpBlkHora');
    if (!s) return;
    s.innerHTML = '<option value="dia_todo">Dia Todo</option>';
    for (let h = 7; h < 22; h++) {
        ['00', '30'].forEach(m => {
            const t = `${String(h).padStart(2, '0')}:${m}`;
            s.innerHTML += `<option value="${t}">${t}</option>`;
        });
    }
};

App.doBloquearBP = async function() {
    const bd = App.getBarberSession();
    if (!bd?.chefe) { App.toast('Acesso negado', 'err'); return; }
    const targetBarber = document.getElementById('bpBlkBarber')?.value || bd.nome;
    const data = document.getElementById('bpBlkDate').value;
    const hora = document.getElementById('bpBlkHora').value;
    const motivo = document.getElementById('bpBlkMotivo').value || 'Bloqueado';
    if (!data) { App.toast('Selecione uma data', 'err'); return; }
    const k = `bloq_${targetBarber}_${data}_${hora.replace(':', '-')}`;
    await db.ref('bloqueios/' + k).set({
        barbeiro: targetBarber,
        data,
        hora,
        motivo,
        k,
        criadoPor: bd.nome
    });
    App.toast(`Horário de ${targetBarber} bloqueado ✓`, 'ok');
    App.loadBPBloqueisos();
    App.loadEquipeBloqueios();
    document.getElementById('bpBlkDate').value = '';
    document.getElementById('bpBlkMotivo').value = '';
};

App.loadBPBloqueisos = async function() {
    const snap = await db.ref('bloqueios').once('value');
    const todos = snap.val() || {};
    const bd = App.getBarberSession();
    const meus = Object.values(todos).filter(x => x.barbeiro === bd.nome);
    const el = document.getElementById('bpBlkList');
    if (!el) return;
    if (!meus.length) {
        el.innerHTML = '<div class="empty"><div class="empty-ic">✅</div>Nenhum horário bloqueado para você</div>';
    } else {
        meus.sort((a, b) => a.data.localeCompare(b.data) || a.hora.localeCompare(b.hora));
        el.innerHTML = meus.map(x => `<div class="bi"><div class="bi-info"><span class="bi-self">👑 Você</span><strong>${App.fmtDisplay(x.data)} · ${x.hora === 'dia_todo' ? 'Dia Todo' : x.hora}</strong><span>${x.motivo}</span></div><div class="bi-actions"><button class="btn-rm" onclick="App.rmBlkBP('${x.k}')">✕ Remover</button></div></div>`).join('');
    }
    const sec = document.getElementById('equipeBloqSection');
    if (sec) sec.style.display = bd.chefe ? 'block' : 'none';
};

App.loadEquipeBloqueios = async function() {
    const snap = await db.ref('bloqueios').once('value');
    const todos = snap.val() || {};
    const bd = App.getBarberSession();
    const equipe = Object.values(todos).filter(x => x.barbeiro !== bd.nome);
    const el = document.getElementById('bpEquipeBlkList');
    if (!el) return;
    const sec = document.getElementById('equipeBloqSection');
    if (sec) sec.style.display = 'block';
    if (!equipe.length) {
        el.innerHTML = '<div class="empty"><div class="empty-ic">👥</div>Nenhum funcionário com horários bloqueados</div>';
        return;
    }
    equipe.sort((a, b) => a.data.localeCompare(b.data) || a.hora.localeCompare(b.hora));
    el.innerHTML = equipe.map(x => `<div class="bi"><div class="bi-info"><span class="bi-barber">✂ ${x.barbeiro}</span><strong>${App.fmtDisplay(x.data)} · ${x.hora === 'dia_todo' ? 'Dia Todo' : x.hora}</strong><span>${x.motivo}</span></div><div class="bi-actions"><button class="btn-rm" onclick="App.rmBlkBP('${x.k}')">✕ Remover</button></div></div>`).join('');
};

App.rmBlkBP = async function(k) {
    await db.ref('bloqueios/' + k).remove();
    App.toast('Bloqueio removido ✓', 'ok');
    App.loadBPBloqueisos();
    const bd = App.getBarberSession();
    if (bd?.chefe) App.loadEquipeBloqueios();
};

// Equipe
App.loadBPEquipe = async function() {
    const snap = await db.ref('barbers').once('value');
    const barbs = snap.val() || {};
    const el = document.getElementById('bpEquipeList');
    if (!el) return;
    const bd = App.getBarberSession();
    const entries = Object.entries(barbs);
    if (!entries.length) {
        el.innerHTML = '<div class="empty">Nenhum barbeiro cadastrado</div>';
        return;
    }
    el.innerHTML = entries.map(([key, b]) =>
        `<div class="mgmt-item"><div class="info"><strong>${b.nome}</strong><span>@${key} · ${b.role || 'Barber'}</span>${b.chefe ? '<span class="tag">Chefe</span>' : ''}</div>${key !== bd.username ? `<button class="btn-xs danger" onclick="App.removeBarber('${key}','${b.nome}')">Remover</button>` : '<span style="font-size:0.6rem;color:var(--muted);">Você</span>'}</div>`
    ).join('');
};

App.addBarber = async function() {
    const nome = document.getElementById('bpNewBarberNome').value.trim();
    const user = document.getElementById('bpNewBarberUser').value.trim().toLowerCase();
    const role = document.getElementById('bpNewBarberRole').value.trim();
    const senha = document.getElementById('bpNewBarberSenha').value;
    if (!nome || !user || !senha) { App.toast('Preencha todos os campos', 'err'); return; }
    if (!/^[a-z0-9_]+$/.test(user)) { App.toast('Usuário inválido', 'err'); return; }
    const snap = await db.ref('barbers/' + user).once('value');
    if (snap.exists()) { App.toast('Usuário já existe', 'err'); return; }
    await db.ref('barbers/' + user).set({ nome, senha, role: role || 'Barber', chefe: false, inicial: nome[0].toUpperCase() });
    App.toast('Barbeiro ' + nome + ' adicionado! ✓', 'ok');
    ['bpNewBarberNome', 'bpNewBarberUser', 'bpNewBarberRole', 'bpNewBarberSenha'].forEach(id => document.getElementById(id).value = '');
    App.loadBPEquipe();
    App.loadBarbersForClient();
    App.populateBloqBarberSelect();
};

App.removeBarber = async function(key, nome) {
    if (!confirm(`Remover ${nome} da equipe?`)) return;
    await db.ref('barbers/' + key).remove();
    App.toast(nome + ' removido', 'ok');
    App.loadBPEquipe();
    App.loadBarbersForClient();
    App.populateBloqBarberSelect();
};

// Serviços
App.loadBPServicos = async function() {
    const snap = await db.ref('servicos').once('value');
    const svcs = snap.val() || {};
    const el = document.getElementById('bpServsList');
    if (!el) return;
    const entries = Object.entries(svcs);
    if (!entries.length) {
        el.innerHTML = '<div class="empty">Nenhum serviço cadastrado</div>';
        return;
    }
    el.innerHTML = entries.map(([key, s]) =>
        `<div class="mgmt-item"><div class="info"><strong>${s.icone || '✂️'} ${s.nome}</strong><span>R$${s.preco} · ${s.duracao || '?'}</span></div><div style="display:flex;gap:5px;flex-wrap:wrap;"><button class="btn-xs" onclick="App.editService('${key}')">Editar</button><button class="btn-xs danger" onclick="App.removeService('${key}','${s.nome}')">Remover</button></div></div>`
    ).join('');
    const hs = document.getElementById('histSvc');
    if (hs) hs.innerHTML = '<option value="todos">Todos</option>' + Object.values(svcs).map(s => `<option value="${s.nome}">${s.nome}</option>`).join('');
};

App.editService = function(key) {
    const s = App.servicosCache[key];
    if (!s) return;
    document.getElementById('bpSvcNome').value = s.nome || '';
    document.getElementById('bpSvcIcone').value = s.icone || '';
    document.getElementById('bpSvcPreco').value = s.preco || '';
    document.getElementById('bpSvcDur').value = s.duracao || '';
    document.getElementById('bpSvcDesc').value = s.descricao || '';
    document.getElementById('bpSvcEditKey').value = key;
    document.getElementById('bpSvcSaveBtn').textContent = 'Salvar Alterações';
    document.getElementById('bpSvcCancelBtn').style.display = '';
};

App.cancelEditService = function() {
    ['bpSvcNome', 'bpSvcIcone', 'bpSvcPreco', 'bpSvcDur', 'bpSvcDesc'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('bpSvcEditKey').value = '';
    document.getElementById('bpSvcSaveBtn').textContent = 'Adicionar Serviço';
    document.getElementById('bpSvcCancelBtn').style.display = 'none';
};

App.saveService = async function() {
    const nome = document.getElementById('bpSvcNome').value.trim();
    const icone = document.getElementById('bpSvcIcone').value.trim() || '✂️';
    const preco = parseFloat(document.getElementById('bpSvcPreco').value);
    const duracao = document.getElementById('bpSvcDur').value.trim();
    const descricao = document.getElementById('bpSvcDesc').value.trim();
    const editKey = document.getElementById('bpSvcEditKey').value;
    if (!nome || isNaN(preco)) { App.toast('Preencha nome e preço', 'err'); return; }
    const key = editKey || nome.toLowerCase().replace(/[^a-z0-9]/g, '_').replace(/_+/g, '_');
    try {
        if (editKey && editKey !== key) await db.ref('servicos/' + editKey).remove();
        await db.ref('servicos/' + key).set({ nome, icone, preco, duracao, descricao });
        App.toast(editKey ? 'Serviço atualizado! ✓' : 'Serviço adicionado! ✓', 'ok');
        App.cancelEditService();
        App.loadBPServicos();
        App.loadServicesForClient();
    } catch (e) { App.toast('Erro: ' + e.message, 'err'); }
};

App.removeService = async function(key, nome) {
    if (!confirm(`Remover "${nome}"?`)) return;
    await db.ref('servicos/' + key).remove();
    App.toast('Serviço removido', 'ok');
    App.loadBPServicos();
    App.loadServicesForClient();
};
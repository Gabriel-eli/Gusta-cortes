// auth.js
App.setSC = function(o) { try { localStorage.setItem('gc_c', JSON.stringify(o)); } catch(e) {} };
App.getSC = function() { try { return JSON.parse(localStorage.getItem('gc_c')); } catch { return null; } };
App.clearSC = function() { localStorage.removeItem('gc_c'); };

App.doCadastro = async function() {
    const nome = document.getElementById('cNome').value.trim();
    const email = document.getElementById('cEmailC').value.trim().toLowerCase();
    const senha = document.getElementById('cSenhaC').value;
    if (!nome || !email || senha.length < 6) { App.toast('Preencha todos os campos corretamente','err'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { App.toast('Email inválido','err'); return; }
    const k = email.replace(/[.@]/g,'_');
    try {
        const snap = await db.ref('clientes/'+k).once('value');
        if (snap.exists()) { App.toast('Email já cadastrado','err'); return; }
        await db.ref('clientes/'+k).set({ nome, email, senha, criadoEm: new Date().toISOString() });
        const s = { nome, email, k };
        App.setSC(s); App.showArea(s);
        App.toast('Conta criada! Bem-vindo, '+nome.split(' ')[0]+'! ✓','ok');
        document.getElementById('btnCliente').textContent = 'Minha Conta ✓';
        if (App.pendingBooking) App.processPendingBooking();
    } catch(e) { App.toast('Erro: '+e.message,'err'); }
};

App.doLogin = async function() {
    const login = document.getElementById('cLogin').value.trim().toLowerCase();
    const senha = document.getElementById('cSenha').value;
    if (!login || !senha) { App.toast('Preencha email e senha','err'); return; }
    const k = login.replace(/[.@]/g,'_');
    try {
        const snap = await db.ref('clientes/'+k).once('value');
        if (!snap.exists() || snap.val().senha !== senha) { App.toast('Credenciais inválidas','err'); return; }
        const s = { nome: snap.val().nome, email: snap.val().email || login, k };
        App.setSC(s); App.showArea(s);
        App.toast('Bem-vindo, '+snap.val().nome.split(' ')[0]+'! ✓','ok');
        document.getElementById('btnCliente').textContent = 'Minha Conta ✓';
        if (App.pendingBooking) App.processPendingBooking();
    } catch(e) { App.toast('Erro: '+e.message,'err'); }
};

App.doLogout = function() {
    App.clearSC(); App.showV('vLogin'); App.toast('Até logo!');
    App.closeM('mCliente');
    document.getElementById('btnCliente').textContent = 'Minha Conta';
    App.pendingBooking = null;
};

App.showArea = function(s) {
    App.showV('vArea');
    document.getElementById('areaNome').textContent = 'Olá, '+s.nome.split(' ')[0]+'!';
    App.loadCliApts(s.email);
};

App.loadCliApts = async function(email) {
    const snap = await db.ref('agendamentos').once('value');
    const meus = Object.values(snap.val()||{}).filter(a => a.emailCliente === email);
    const el = document.getElementById('cliApts');
    if (!meus.length) { el.innerHTML = '<div class="empty"><div class="empty-ic">📅</div>Nenhum agendamento encontrado</div>'; return; }
    meus.sort((a,b) => a.data.localeCompare(b.data));
    el.innerHTML = meus.map(a => `<div class="apt"><div class="at">${a.hora}</div><div class="ac"><strong>${App.fmtDisplay(a.data)}</strong><span>${a.servico} · ${a.barbeiro}</span></div><span class="${a.concluido?'ab-done':'ab'}">${a.concluido?'✓ Concluído':'Confirmado'}</span></div>`).join('');
};

App.processPendingBooking = function() {
    if (!App.pendingBooking) return;
    const { barber, nome, svc, date, time, id } = App.pendingBooking;
    const cli = App.getSC();
    db.ref('agendamentos/'+id).set({
        cliente: nome, servico: svc, barbeiro: barber,
        data: date, hora: time, emailCliente: cli ? cli.email : '',
        criadoEm: new Date().toISOString(), concluido: false
    })
    .then(() => {
        App.toast('Agendamento confirmado! ✓','ok');
        document.getElementById('nomeC').value = '';
        App.selTime = null;
        document.querySelectorAll('.ts').forEach(s => s.classList.remove('sel'));
        App.pendingBooking = null;
        App.closeM('mCliente');
    })
    .catch(err => App.toast('Erro: '+err.message,'err'));
};

// Barbeiro Auth
App.setBarberSession = function(o) { try { localStorage.setItem('gc_barber', JSON.stringify(o)); } catch(e) {} };
App.getBarberSession = function() { try { return JSON.parse(localStorage.getItem('gc_barber')); } catch { return null; } };
App.clearBarberSession = function() { localStorage.removeItem('gc_barber'); };

App.doLoginBarberPortal = async function() {
    const u = document.getElementById('bpUser').value.trim().toLowerCase();
    const s = document.getElementById('bpSenha').value;
    if (!u || !s) { App.toast('Preencha usuário e senha','err'); return; }
    try {
        const snap = await db.ref('barbers/'+u).once('value');
        if (!snap.exists() || snap.val().senha !== s) { App.toast('Credenciais inválidas','err'); return; }
        const bData = snap.val(); bData.username = u;
        App.setBarberSession(bData); App.showBarberDashboard(bData);
        App.toast('Bem-vindo, '+bData.nome+'! ✓','ok');
    } catch(e) { App.toast('Erro: '+e.message,'err'); }
};

App.showBarberDashboard = function(bData) {
    document.getElementById('bp-login-screen').style.display = 'none';
    document.getElementById('bp-dashboard').style.display = 'block';
    document.getElementById('bpAv').textContent = bData.inicial || bData.nome[0];
    document.getElementById('bpName').textContent = bData.nome;
    document.getElementById('bpRole').textContent = bData.role || 'Barber';
    document.querySelectorAll('.chef-only').forEach(t => { t.style.display = bData.chefe ? '' : 'none'; });
    document.querySelectorAll('.bp-tab').forEach(t => t.classList.remove('on'));
    document.querySelector('.bp-tab[data-tab="agenda"]').classList.add('on');
    ['agenda','bloq','equipe','servs','stats','historico'].forEach(t => {
        const el = document.getElementById('bp-tab-'+t);
        if (el) el.style.display = t === 'agenda' ? 'block' : 'none';
    });
    App.currentAgendaPeriod = 'dia';
    App.loadBPAgenda('dia');
    App.updateHeaderHeight();
    if (bData.chefe) {
        App.populateBloqBarberSelect();
        App.loadBPBloqueisos();
        App.populateBPBlkTime();
        App.loadBPEquipe();
        App.loadBPServicos();
        App.currentFatPeriod = 'mes';
        App.calcBPStats('mes');
        App.loadHistDropdowns();
    }
};

App.logoutBarberPortal = function() {
    App.clearBarberSession();
    document.getElementById('bp-login-screen').style.display = 'flex';
    document.getElementById('bp-dashboard').style.display = 'none';
    document.getElementById('bpUser').value = '';
    document.getElementById('bpSenha').value = '';
    if (window._bpCS) { window._bpCS.destroy(); window._bpCS = null; }
    if (window._bpCM) { window._bpCM.destroy(); window._bpCM = null; }
    App.toast('Sessão encerrada');
};

// Botão "Minha Conta"
document.getElementById('btnCliente').addEventListener('click', e => {
    e.preventDefault();
    const s = App.getSC();
    if (s) { App.showArea(s); App.openM('mCliente'); }
    else { App.showV('vLogin'); App.openM('mCliente'); }
});
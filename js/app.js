console.log('App carregado:', Object.keys(App));

// app.js – inicialização e orquestração geral
window.App = window.App || {};

// Função para verificar modo barbeiro
App.isBarberMode = function() {
    return window.location.hash === '#barber';
};

App._modoBarberAtivo = false;

App.switchToBarberMode = function() {
    document.getElementById('app-client').style.display = 'none';
    document.getElementById('app-barber').style.display = 'block';
    document.body.style.overflow = 'auto';
    const bs = App.getBarberSession();
    if (bs) App.showBarberDashboard(bs);
    else {
        document.getElementById('bp-login-screen').style.display = 'flex';
        document.getElementById('bp-dashboard').style.display = 'none';
    }
    App.updateHeaderHeight();
    App._modoBarberAtivo = true;
};

App.switchToClientMode = function() {
    document.getElementById('app-client').style.display = '';
    document.getElementById('app-barber').style.display = 'none';
    document.body.style.overflow = '';
    window.location.hash = '';
    App._modoBarberAtivo = false;
};

App.voltarSite = function() {
    App.switchToClientMode();
    window.scrollTo({ top: 0, behavior: 'smooth' });
};

// Seed inicial (apenas se vazio)
App.seedFirebase = async function() {
    const sv = await db.ref('servicos').once('value');
    if (!sv.exists()) {
        await db.ref('servicos').set({
            'corte_masculino': { nome: 'Corte Masculino', preco: 45, duracao: '40 minutos', descricao: 'Lavagem, corte personalizado e finalização com produtos premium.', icone: '✂️' },
            'barba': { nome: 'Barba', preco: 35, duracao: '30 minutos', descricao: 'Modelagem com toalha quente, navalha e hidratação completa.', icone: '🪒' },
            'corte_barba': { nome: 'Corte + Barba', preco: 70, duracao: '70 minutos', descricao: 'O combo completo, do início ao fim, com atenção máxima aos detalhes.', icone: '👑' }
        });
    }
    const bv = await db.ref('barbers').once('value');
    if (!bv.exists()) {
        await db.ref('barbers').set({
            'gusta': { nome: 'Gusta', senha: 'gusta123', role: '👑 Head Barber', chefe: true, inicial: 'G' },
            'coreia': { nome: 'Coreia', senha: 'coreia123', role: 'Senior Barber', chefe: false, inicial: 'C' },
            'vitor': { nome: 'Vitor', senha: 'vitor123', role: 'Barber Especialista', chefe: false, inicial: 'V' }
        });
    }
};

App.init = async function() {
    await App.seedFirebase();
    await App.loadServicesForClient();
    await App.loadBarbersForClient();

    // Verifica sessão do cliente
    const cliS = App.getSC();
    if (cliS) document.getElementById('btnCliente').textContent = 'Minha Conta ✓';

    // Verifica modo barbeiro
    if (App.isBarberMode()) {
        App.switchToBarberMode();
        const bs = App.getBarberSession();
        if (bs) {
            const snap = await db.ref('barbers/' + bs.username).once('value');
            if (snap.exists()) {
                const fd = snap.val();
                fd.username = bs.username;
                App.setBarberSession(fd);
                App.showBarberDashboard(fd);
            }
        }
    }

    // Listener de hash para alternar modos
    window.addEventListener('hashchange', () => {
        if (App.isBarberMode()) {
            App.switchToBarberMode();
        } else {
            App.switchToClientMode();
        }
    });

    // Se acessar diretamente o #barber, forçar
    if (window.location.hash === '#barber' && !App._modoBarberAtivo) {
        App.switchToBarberMode();
    }
};

// Iniciar
document.addEventListener('DOMContentLoaded', App.init);
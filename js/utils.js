// utils.js
const App = window.App || {};

App.toast = function(msg, type = '') {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.className = 'toast' + (type ? ' ' + type : '');
    t.classList.add('on');
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.remove('on'), 3200);
};

App.toISODate = function(d) {
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
};

App.fmtDisplay = function(iso) {
    if (!iso) return '';
    const [y, m, d] = iso.split('-');
    return `${d}/${m}`;
};

App.parseISO = function(str) {
    const [y, m, d] = str.split('-').map(Number);
    return new Date(y, m-1, d);
};

App.openM = function(id) {
    document.getElementById(id).classList.add('open');
};
App.closeM = function(id) {
    document.getElementById(id).classList.remove('open');
};

App.showV = function(id) {
    ['vLogin','vCad','vArea'].forEach(v => {
        const el = document.getElementById(v);
        if (el) el.style.display = 'none';
    });
    document.getElementById(id).style.display = 'block';
};

// Menu mobile
App.toggleMenu = function() {
    const nl = document.getElementById('navLinks');
    nl.classList.toggle('active');
    document.getElementById('hamburger').textContent = nl.classList.contains('active') ? '✕' : '☰';
};
App.closeMenu = function() {
    document.getElementById('navLinks').classList.remove('active');
    document.getElementById('hamburger').textContent = '☰';
};
document.addEventListener('click', e => {
    const nav = document.getElementById('nav');
    const nl = document.getElementById('navLinks');
    if (nl && nl.classList.contains('active') && !nav.contains(e.target)) App.closeMenu();
});
window.addEventListener('scroll', () => {
    const nl = document.getElementById('navLinks');
    if (nl && nl.classList.contains('active')) App.closeMenu();
    const n = document.getElementById('nav');
    if (n) n.classList.toggle('scrolled', scrollY > 50);
}, { passive: true });

// Reveal observer
App.rObs = new IntersectionObserver(entries => {
    entries.forEach(e => {
        if (e.isIntersecting) e.target.classList.add('on');
    });
}, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });
document.querySelectorAll('.reveal, .reveal-l, .reveal-r').forEach(el => App.rObs.observe(el));

// Fechar modais com ESC
document.addEventListener('keydown', e => {
    if (e.key === 'Escape') document.querySelectorAll('.mbk.open').forEach(m => m.classList.remove('open'));
});
// Fechar modal ao clicar no fundo
document.querySelectorAll('.mbk').forEach(m => m.addEventListener('click', e => {
    if (e.target === m) m.classList.remove('open');
}));
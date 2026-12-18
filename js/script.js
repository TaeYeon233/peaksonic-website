const menu = document.querySelector('#menu');
const nav = document.querySelector('nav');
function setMenu(open) {
    menu.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('open', open);
}
menu.onclick = () => setMenu(!nav.classList.contains('open'));
document.addEventListener('click', event => {
    if (!menu.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
        setMenu(false);
        menu.focus();
    }
});
document.addEventListener('focusin', event => {
    if (!event.target.closest('header')) setMenu(false);
});
matchMedia('(max-width: 900px)').addEventListener('change', () => setMenu(false));

const sections = [...document.querySelectorAll('main > section')];
const navLinks = [...nav.querySelectorAll('a')];
function updateNav() {
    const section = sections.findLast(el => el.getBoundingClientRect().top <= 115);
    const end = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    for (const link of navLinks) {
        if (!end && link.hash === '#' + section?.id) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
    }
}
window.addEventListener('scroll', updateNav, { passive: true });
window.addEventListener('resize', updateNav);
updateNav();

// Keep links to the previous site sections working.
const oldLinks = { '#portfolio': '#sessions', '#services': '#sessions' };
if (oldLinks[location.hash]) location.replace(oldLinks[location.hash]);

const gallery = document.querySelector('.gallery');
const photos = [...gallery.querySelectorAll('img')];
const captions = gallery.querySelectorAll('.caption [data-zh]');
const counter = gallery.querySelector('.counter');
let current = 0;
function changePhoto(step) {
    current = (current + step + photos.length) % photos.length;
    photos.forEach((photo, index) => {
        if (index === current) photo.removeAttribute('aria-hidden');
        else photo.setAttribute('aria-hidden', 'true');
        captions[index].hidden = index !== current;
    });
    counter.firstChild.nodeValue = String(current + 1).padStart(2, '0') + ' ';
}
const [previous, next] = gallery.querySelectorAll('button');
previous.onclick = () => changePhoto(-1);
next.onclick = () => changePhoto(1);
gallery.onkeydown = event => {
    if (event.key === 'ArrowLeft') changePhoto(-1);
    if (event.key === 'ArrowRight') changePhoto(1);
};

const form = document.querySelector('#contactForm');
const submit = form.querySelector('button');
const statusLine = form.querySelector('[role=status]');
const language = document.querySelector('#language');
let english = true;
let messageState = '';
const feedback = {
    sending: ['正在发送…', 'Sending…'],
    sent: ['留言已发送，我们会通过邮件回复你。', 'Thanks! We’ll be in touch by email.'],
    error: ['暂时没能发出，请稍后再试。', 'Couldn’t send your message. Please try again later.'],
    blank: ['请填写录音想法。', 'Please tell us about your recording.']
};
function showFeedback(state) {
    messageState = state;
    statusLine.textContent = state ? feedback[state][Number(english)] : '';
}

// Keep the initial English copy available when switching back from Chinese.
const translations = [];
for (const [attribute, property] of [
    ['data-zh', 'textContent'], ['data-zh-alt', 'alt'],
    ['data-zh-label', 'ariaLabel'], ['data-zh-placeholder', 'placeholder'],
    ['data-zh-content', 'content']
]) {
    document.querySelectorAll('[' + attribute + ']').forEach(element => {
        translations.push({element, property, en: element[property], zh: element.getAttribute(attribute)});
    });
}
function setLanguage(useEnglish) {
    english = useEnglish;
    document.documentElement.lang = english ? 'en' : 'zh-CN';
    language.querySelector('span').textContent = english ? '中文' : 'EN';
    language.setAttribute('aria-label', english ? '切换到中文' : 'Switch to English');
    for (const {element, property, zh, en} of translations) element[property] = english ? en : zh;
    showFeedback(messageState);
    updateNav();
}
language.onclick = () => {
    setLanguage(!english);
    try { localStorage.setItem('peak-language', document.documentElement.lang); } catch {}
};
try {
    if (localStorage.getItem('peak-language') === 'zh-CN') setLanguage(false);
} catch {}

form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    const data = Object.fromEntries(new FormData(form));
    if (!data.message.trim()) {
        showFeedback('blank');
        form.elements.message.focus();
        return;
    }
    submit.disabled = true;
    showFeedback('sending');
    try {
        const response = await fetch('/api/contact', {
            method: 'POST',
            headers: {'Content-Type': 'application/json', 'Accept': 'application/json'},
            body: JSON.stringify(data)
        });
        if (!response.ok || !(await response.json()).ok) throw new Error('Send failed');
        form.reset();
        showFeedback('sent');
    } catch {
        showFeedback('error');
    } finally {
        submit.disabled = false;
    }
};

// A decorative waveform with a short, one-time sweep. No audio or microphone access.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
let frame;
function drawWave(animate) {
    cancelAnimationFrame(frame);
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const scale = Math.min(devicePixelRatio, 2);
    canvas.width = width * scale;
    canvas.height = height * scale;
    ctx.scale(scale, scale);
    const colors = getComputedStyle(canvas);
    const wave = ctx.createLinearGradient(0, 0, width, 0);
    wave.addColorStop(0.15, colors.getPropertyValue('--accent').trim());
    wave.addColorStop(0.85, colors.getPropertyValue('--signal').trim());
    ctx.fillStyle = wave;
    const peaks = [[.06,.38],[.135,.85],[.18,.42],[.27,.54],[.34,.24],[.46,.35],[.52,.68],[.59,.28],[.71,.5],[.76,.88],[.84,.27],[.94,.46]];
    const bars = [];
    for (let x = 0; x < width; x += 4) {
        const amplitude = peaks.reduce((sum, [center, size]) =>
            sum + size * Math.exp(-(((x / width - center) / .027) ** 2)), 0);
        const variation = .18 + .82 * Math.abs(Math.sin(x * 94.9) * Math.cos(x * .034));
        bars.push(1 + height * .5 * (.05 + amplitude) * variation);
    }
    const start = performance.now();
    function paint(time) {
        const progress = animate ? (time - start) / 2100 : 1;
        ctx.clearRect(0, 0, width, height);
        bars.forEach((bar, i) => {
            const x = i * 4;
            const distance = (x / width - progress * 1.4 + .2) / .09;
            const pulse = Math.exp(-distance * distance);
            const h = bar * (1 + .2 * pulse);
            ctx.globalAlpha = .62 + .38 * pulse;
            ctx.fillRect(x, height / 2 - h, 1.6, 2 * h);
        });
        if (progress < 1) frame = requestAnimationFrame(paint);
    }
    paint(start);
}
drawWave(!reduced.matches);
window.addEventListener('resize', () => drawWave(false));
reduced.addEventListener('change', () => drawWave(false));

if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
            if (entry.isIntersecting) {
                entry.target.classList.add('reveal');
                observer.unobserve(entry.target);
            }
        }
    }, {threshold: .1});
    document.querySelectorAll('article, .studio img, .questions').forEach(el => observer.observe(el));
}

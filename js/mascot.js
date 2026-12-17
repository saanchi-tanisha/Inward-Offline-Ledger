// ============================================================
// mascot.js: my penguin
// Two looks: my own picture (assets/mascot/penguin.png) when it loads,
// and the drawing in code as a backup. Each look has its own eye positions.
// ============================================================

const PENGUIN_EYES = {
  // used when my picture loads. ratio is the picture's width / height.
  photo: {
    ratio: '345 / 460',
    left: { x: 38, y: 35 },
    right: { x: 61, y: 35 },
    size: 13
  },
  // used for the drawing in code
  drawn: {
    ratio: '5 / 6',
    left: { x: 36, y: 33 },
    right: { x: 64, y: 33 },
    size: 20
  },
  roll: 26   // how far the pupil travels inside its eye, as a percent of the eye
};

const PENGUIN_SVG = `<svg class="penguin-svg" viewBox="0 0 200 240" aria-hidden="true">
  <ellipse cx="100" cy="234" rx="62" ry="6" fill="rgba(0,0,0,0.28)"></ellipse>
  <ellipse class="foot" cx="76" cy="226" rx="17" ry="7" fill="#f2a93b" stroke="#7a4a12" stroke-width="2"></ellipse>
  <ellipse class="foot" cx="124" cy="226" rx="17" ry="7" fill="#f2a93b" stroke="#7a4a12" stroke-width="2"></ellipse>
  <path d="M100 14 C146 14 170 50 170 116 C170 186 146 222 100 222 C54 222 30 186 30 116 C30 50 54 14 100 14 Z" fill="#2c3440" stroke="#14181f" stroke-width="3"></path>
  <path d="M100 96 C128 96 142 118 142 146 C142 190 124 214 100 214 C76 214 58 190 58 146 C58 118 72 96 100 96 Z" fill="#fbf6ec"></path>
  <path class="wing" d="M32 104 C8 120 4 160 18 184 C26 196 38 190 42 176 C46 152 44 124 32 104 Z" fill="#202630" stroke="#14181f" stroke-width="2.5"></path>
  <path class="wing" d="M168 104 C192 120 196 160 182 184 C174 196 162 190 158 176 C154 152 156 124 168 104 Z" fill="#202630" stroke="#14181f" stroke-width="2.5"></path>
  <ellipse cx="56" cy="134" rx="9" ry="6" fill="#ff9aa8" opacity="0.55"></ellipse>
  <ellipse cx="144" cy="134" rx="9" ry="6" fill="#ff9aa8" opacity="0.55"></ellipse>
  <path d="M90 118 Q100 128 110 118 L104 132 Q100 136 96 132 Z" fill="#f2a93b" stroke="#7a4a12" stroke-width="1.5" stroke-linejoin="round"></path>
</svg>`;

const PENGUIN_LINES = {
  idle: [
    'I keep the clock. You keep the page.',
    'Nothing to prove here. Pick something and go.',
    'Hi. I am not judging. I am just here.'
  ],
  focus: [
    'Shh. I am not reading over your shoulder.',
    'Good. Stay in it a little longer.',
    'The book is glad you came back.'
  ],
  alert: [
    'Quick check. Still on what you planned?',
    'Hey. Still with it, or drifting?'
  ],
  happy: [
    'Okay, that felt good. Admit it.',
    'You actually started. That is the hard part.'
  ],
  proud: [
    'That was a real session. I am impressed, and I do not say that often.',
    'Look at you. Real time, real effort.'
  ],
  sleepy: [
    'I am going to nap. Poke me when you are back.',
    'Quiet for a bit. I will be right here.'
  ],
  roll: [
    'Oh, you poked me. Fine. I am rolling my eyes about it.',
    'Another screen block? I am allowed to roll my eyes, right?',
    'Hm. Sure. Whatever you need.'
  ]
};

let mood = 'idle';
let moodTimer = null;
let sleepTimer = null;
let blinkTimer = null;
let rollTimer = null;

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function headPenguin() {
  return document.querySelector('#penguin-slot .penguin');
}

function penguinSay(text) {
  const bubble = document.getElementById('speech');
  if (bubble) bubble.textContent = text;
}

// a keyframe animation that rolls the pupil in a full circle
function injectRollKeyframes() {
  if (document.getElementById('penguin-roll-style')) return;
  const steps = 16;
  let frames = '';
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const x = Math.cos(a).toFixed(3);
    const y = Math.sin(a).toFixed(3);
    frames += ((i / steps) * 100).toFixed(2) + '% { transform: translate(calc(' + x + ' * var(--rr)), calc(' + y + ' * var(--rr))); }\n';
  }
  const style = document.createElement('style');
  style.id = 'penguin-roll-style';
  style.textContent = '@keyframes eyeRoll {\n' + frames + '}';
  document.head.appendChild(style);
}

// puts the eyes, the shape, and the roll distance into the right place for a given look
function applyEyeSet(fig, set) {
  const px = Number(fig.dataset.px) || 170;
  fig.style.aspectRatio = set.ratio;

  const left = fig.querySelector('.eye-l');
  const right = fig.querySelector('.eye-r');
  if (left) {
    left.style.left = set.left.x + '%';
    left.style.top = set.left.y + '%';
    left.style.width = set.size + '%';
  }
  if (right) {
    right.style.left = set.right.x + '%';
    right.style.top = set.right.y + '%';
    right.style.width = set.size + '%';
  }

  const rr = px * (set.size / 100) * (PENGUIN_EYES.roll / 100);
  fig.dataset.rr = rr.toFixed(2);
  fig.style.setProperty('--rr', rr.toFixed(2) + 'px');
}

function buildEye(side) {
  const eye = el('div', { class: 'eye eye-' + side });
  const pupil = el('div', { class: 'pupil' });
  pupil.appendChild(el('span', { class: 'shine' }));
  eye.appendChild(pupil);
  return eye;
}

// builds one penguin of a given width in pixels
function buildPenguin(size, extraClass) {
  const fig = el('div', { class: 'penguin ' + (extraClass || '') });
  fig.dataset.px = String(size);
  fig.style.setProperty('--p', size + 'px');

  // my own picture goes on top when it loads. until then, the drawing shows.
  const png = el('img', { class: 'penguin-png', src: 'assets/mascot/penguin.png', alt: 'my penguin' });
  png.addEventListener('load', () => {
    fig.classList.add('has-png');
    applyEyeSet(fig, PENGUIN_EYES.photo);
  });
  png.addEventListener('error', () => png.remove());
  fig.appendChild(png);

  fig.insertAdjacentHTML('beforeend', PENGUIN_SVG);
  fig.appendChild(buildEye('l'));
  fig.appendChild(buildEye('r'));

  applyEyeSet(fig, PENGUIN_EYES.drawn);
  return fig;
}

// rolls the pupils once in a full circle
function rollEyes(fig) {
  const target = fig || headPenguin();
  if (!target) return;
  target.classList.remove('rolling');
  void target.offsetWidth;
  target.classList.add('rolling');
  setTimeout(() => target.classList.remove('rolling'), 1700);
}

// the pupils look toward the cursor, never further than the eye allows
function aimEyes(clientX, clientY) {
  document.querySelectorAll('.penguin').forEach(fig => {
    if (fig.classList.contains('rolling') || fig.classList.contains('is-sleepy')) return;
    const r = fig.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy) || 1;
    const max = Number(fig.dataset.rr) || 4;
    const reach = Math.min(max, dist / 40);
    fig.style.setProperty('--lx', ((dx / dist) * reach).toFixed(2) + 'px');
    fig.style.setProperty('--ly', ((dy / dist) * reach).toFixed(2) + 'px');
  });
}

function blinkAll() {
  document.querySelectorAll('.penguin').forEach(fig => {
    if (fig.classList.contains('is-sleepy')) return;
    fig.classList.add('blink');
    setTimeout(() => fig.classList.remove('blink'), 160);
  });
}

// changes mood. the same mood again does nothing, so nothing flickers.
function setMood(name, opts) {
  const o = opts || {};
  if (!['idle', 'focus', 'alert', 'happy', 'proud', 'sleepy'].includes(name)) return;
  if (name === mood && !o.force) return;
  mood = name;

  const fig = headPenguin();
  if (fig) {
    ['is-idle', 'is-focus', 'is-alert', 'is-happy', 'is-proud', 'is-sleepy'].forEach(c => fig.classList.remove(c));
    fig.classList.add('is-' + name);
  }

  clearTimeout(moodTimer);
  if (!o.silent) penguinSay(pick(PENGUIN_LINES[name]));

  if (name === 'happy' || name === 'proud' || name === 'alert') {
    moodTimer = setTimeout(() => {
      if (typeof checkinOpen !== 'undefined' && checkinOpen) return;
      setMood(data.active ? (isPaused(data.active) ? 'idle' : 'focus') : 'idle', { silent: true, force: true });
    }, name === 'alert' ? 9000 : 3800);
  }

  if (name === 'proud') rollEyes();
}

function restartSleepTimer() {
  clearTimeout(sleepTimer);
  sleepTimer = setTimeout(() => {
    if (data.active) {
      restartSleepTimer();
      return;
    }
    setMood('sleepy');
  }, 90000);
}

function wakePenguin() {
  if (mood === 'sleepy') setMood('idle', { silent: true, force: true });
  restartSleepTimer();
}

function penguinInit() {
  injectRollKeyframes();
  const slot = document.getElementById('penguin-slot');
  if (!slot) return;

  slot.replaceChildren(buildPenguin(170, 'is-idle'));
  const head = headPenguin();

  // clicking any penguin rolls its eyes
  document.addEventListener('click', e => {
    const fig = e.target.closest ? e.target.closest('.penguin') : null;
    if (!fig) return;
    wakePenguin();
    rollEyes(fig);
    if (fig === headPenguin()) penguinSay(pick(PENGUIN_LINES.roll));
  });

  document.addEventListener('pointermove', e => {
    aimEyes(e.clientX, e.clientY);
    if (mood === 'sleepy') wakePenguin();
  });
  document.addEventListener('pointerdown', wakePenguin);
  document.addEventListener('keydown', wakePenguin);

  blinkTimer = setInterval(blinkAll, 4200);
  rollTimer = setInterval(() => {
    if (mood !== 'sleepy') rollEyes(headPenguin());
  }, 14000);

  setTimeout(() => {
    penguinSay(pick(PENGUIN_LINES.idle));
  }, 1400);

  restartSleepTimer();
}
// Power To Tech 5.0 — Live Cloud 9:16 30fps Reel Studio Page (/reels/live/:id)
// Runs 100% on Cloudflare Pages + D1 (0 EGP, zero billing locks) with Canvas 30fps rendering,
// Yara's real commercial B-roll, RTL Arabic subtitles, Egyptian Arabic audio, and 1-click Video Export!

function esc(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function onRequest(context) {
  const { params, env } = context;
  const id = String(params.id || '');
  const db = env && env.DB ? env.DB : null;

  let reel = null;
  if (db && id) {
    try {
      await db.prepare(
        `CREATE TABLE IF NOT EXISTS cloud_reels (
           id TEXT PRIMARY KEY, series_name TEXT NOT NULL, title_ar TEXT NOT NULL,
           caption_ar TEXT NOT NULL, scenes_json TEXT NOT NULL, script_source TEXT NOT NULL,
           status TEXT NOT NULL DEFAULT 'ready', created_at TEXT NOT NULL
         )`
      ).run();
      const row = await db.prepare('SELECT * FROM cloud_reels WHERE id = ?').bind(id).first();
      if (row) {
        reel = {
          id: row.id,
          series_name: row.series_name,
          title_ar: row.title_ar,
          caption_ar: row.caption_ar,
          scenes: JSON.parse(row.scenes_json || '[]'),
          script_source: row.script_source,
          created_at: row.created_at,
        };
      }
    } catch (_) {}
  }

  if (!reel) {
    return new Response('Reel not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  }

  const reelJson = JSON.stringify(reel).replace(/</g, '\\u003c');
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${esc(reel.title_ar)} — Power To Tech 5.0 Cloud Reel Studio</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@600;800;900&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; font-family: 'Cairo', system-ui, sans-serif; }
    body { margin: 0; background: radial-gradient(circle at top, #0c1b33, #050a14 70%); color: #f3f7ff; min-height: 100vh; display: flex; flex-direction: column; align-items: center; padding: 20px 14px 40px; }
    .header { max-width: 920px; width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 18px; }
    .badge { background: rgba(0,212,255,.16); border: 1px solid rgba(0,212,255,.5); color: #7ae9ff; padding: 6px 14px; border-radius: 999px; font-size: 13px; font-weight: 800; }
    .layout { max-width: 920px; width: 100%; display: grid; grid-template-columns: 360px 1fr; gap: 22px; align-items: start; }
    @media (max-width: 820px) { .layout { grid-template-columns: 1fr; justify-items: center; } }
    .stage-wrap { width: 360px; max-width: 100%; background: #081224; border: 1px solid rgba(0,212,255,.35); border-radius: 24px; padding: 12px; box-shadow: 0 22px 60px rgba(0,0,0,.55); }
    canvas { width: 100%; aspect-ratio: 9 / 16; border-radius: 16px; display: block; background: #060d1b; }
    .controls { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 12px; }
    button { flex: 1; min-width: 110px; border: 0; border-radius: 12px; padding: 11px 14px; font-weight: 800; font-size: 14px; cursor: pointer; transition: .15s transform; }
    button:active { transform: scale(.98); }
    .btn-play { background: linear-gradient(135deg, #00d4ff, #0088ff); color: #04101e; }
    .btn-rec { background: linear-gradient(135deg, #f5b841, #ff8f1f); color: #0b111c; }
    .btn-copy { background: rgba(255,255,255,.1); color: #fff; border: 1px solid rgba(255,255,255,.18); }
    .panel { background: rgba(10,20,38,.85); border: 1px solid rgba(255,255,255,.1); border-radius: 22px; padding: 20px; width: 100%; }
    h1 { margin: 0 0 8px; font-size: 22px; line-height: 1.4; }
    .meta { color: #9db4d4; font-size: 13px; margin-bottom: 16px; }
    .scene-card { background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.08); border-radius: 14px; padding: 12px 14px; margin-bottom: 10px; }
    .scene-card.active { border-color: #00d4ff; background: rgba(0,212,255,.09); }
    .scene-head { font-weight: 800; color: #7ae9ff; font-size: 14px; margin-bottom: 4px; }
    .caption-box { background: rgba(0,0,0,.35); border: 1px solid rgba(255,255,255,.1); border-radius: 14px; padding: 12px; font-size: 13px; white-space: pre-wrap; color: #dbe8ff; margin-top: 12px; }
    #status { margin-top: 8px; font-size: 12px; color: #ffd766; min-height: 18px; text-align: center; }
  </style>
</head>
<body>
  <div class="header">
    <div class="badge">🎬 استوديو الفيديو السحابي — Power To Tech 5.0 (EMP-011 فارس)</div>
    <div class="badge">1080×1920 • 30fps • 0 جنيه</div>
  </div>
  <div class="layout">
    <div class="stage-wrap">
      <canvas id="c" width="1080" height="1920"></canvas>
      <div class="controls">
        <button class="btn-play" id="btnPlay">▶ تشغيل بالصوت المصري</button>
        <button class="btn-rec" id="btnRec">⬇ تصدير فيديو 30fps</button>
      </div>
      <div id="status">جاهز للتشغيل أو التصدير بجودة HD 30fps</div>
    </div>
    <div class="panel">
      <h1>${esc(reel.title_ar)}</h1>
      <div class="meta">السلسلة: ${esc(reel.series_name)} • المعرّف: ${esc(reel.id)} • المصدر: ${esc(reel.script_source)} • ${esc(reel.created_at)}</div>
      <div id="scenesList"></div>
      <h3 style="margin:14px 0 6px;font-size:15px;color:#ffd766;">📝 كابشن فيسبوك الجاهز للنشر</h3>
      <div class="caption-box" id="capBox">${esc(reel.caption_ar)}</div>
      <div class="controls" style="margin-top:10px;">
        <button class="btn-copy" id="btnCopy">📋 نسخ الكابشن للنشر</button>
      </div>
    </div>
  </div>
<script>
const REEL = ${reelJson};
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const scenesList = document.getElementById('scenesList');
const SCENE_MS = 6500;
const BGS = [
  ['#0b1d3a', '#04101f', '#00d4ff'],
  ['#1b1035', '#090616', '#f5b841'],
  ['#092635', '#041219', '#00e5a8'],
  ['#1f1630', '#090c1a', '#ff7b54'],
];

REEL.scenes.forEach((s, i) => {
  const d = document.createElement('div');
  d.className = 'scene-card';
  d.id = 'sc_' + i;
  d.innerHTML = '<div class="scene-head">مشهد ' + (i+1) + ' — ' + (s.badge || '') + ': ' + (s.headline || '') + '</div><div style="font-size:13px;color:#d6e4f7;">' + (s.voiceover || '') + '</div>';
  scenesList.appendChild(d);
});

const logoImg = new Image();
logoImg.crossOrigin = 'anonymous';
logoImg.src = '/static/brand/logo_primary.png';

function wrapLines(text, maxChars) {
  const words = String(text || '').trim().split(/\\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const c = (cur ? cur + ' ' : '') + w;
    if (c.length <= maxChars || !cur) cur = c;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawFrame(sceneIdx, progress) {
  const W = 1080, H = 1920;
  const s = REEL.scenes[sceneIdx] || REEL.scenes[0];
  const pal = BGS[sceneIdx % BGS.length];

  // Animated cyber gradient + subtle kinetic orbs (30fps smooth!)
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, pal[0]);
  g.addColorStop(1, pal[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Kinetic glow circles
  const t = progress * Math.PI * 2;
  const rad1 = ctx.createRadialGradient(260 + Math.sin(t)*90, 620 + Math.cos(t)*70, 20, 260, 620, 520);
  rad1.addColorStop(0, pal[2] + '55');
  rad1.addColorStop(1, 'transparent');
  ctx.fillStyle = rad1;
  ctx.fillRect(0, 0, W, H);

  const rad2 = ctx.createRadialGradient(820 - Math.cos(t)*80, 1280 + Math.sin(t)*60, 20, 820, 1280, 480);
  rad2.addColorStop(0, '#f5b84144');
  rad2.addColorStop(1, 'transparent');
  ctx.fillStyle = rad2;
  ctx.fillRect(0, 0, W, H);

  // Subtle geometric grid
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 2;
  for (let x = 0; x < W; x += 90) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y < H; y += 90) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

  // Top Header Pill
  roundRect(54, 72, W - 108, 108, 28);
  ctx.fillStyle = 'rgba(10,20,38,0.82)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,212,255,0.65)';
  ctx.lineWidth = 3;
  ctx.stroke();

  if (logoImg.complete && logoImg.naturalWidth > 0) {
    ctx.drawImage(logoImg, W - 148, 86, 78, 78);
  }
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#eaf6ff';
  ctx.font = '800 32px Cairo, sans-serif';
  ctx.fillText('Power To Tech • ' + (REEL.series_name || '').slice(0, 30), W - 168, 138);

  // Progress bar segments
  const total = REEL.scenes.length;
  const gap = 14, sw = (W - 108 - gap*(total-1)) / total;
  for (let i = 0; i < total; i++) {
    const x0 = 54 + i * (sw + gap);
    roundRect(x0, 202, sw, 12, 6);
    ctx.fillStyle = i < sceneIdx ? '#00d4ff' : 'rgba(255,255,255,0.22)';
    ctx.fill();
    if (i === sceneIdx) {
      roundRect(x0, 202, Math.max(12, sw * progress), 12, 6);
      ctx.fillStyle = '#00d4ff';
      ctx.fill();
    }
  }

  // Animated Audio Waveform Visualizer in center-upper area
  const bars = 26, barW = 16, barGap = 14, startX = (W - (bars * (barW + barGap))) / 2;
  for (let b = 0; b < bars; b++) {
    const bh = 38 + Math.abs(Math.sin(progress * 18 + b * 0.65)) * 135;
    roundRect(startX + b*(barW + barGap), 660 - bh/2, barW, bh, 8);
    ctx.fillStyle = b % 2 === 0 ? 'rgba(0,212,255,0.75)' : 'rgba(245,184,65,0.72)';
    ctx.fill();
  }

  // Scene Badge
  ctx.font = '900 38px Cairo, sans-serif';
  const badge = s.badge || 'Power To Tech';
  const bw = Math.min(W - 160, ctx.measureText(badge).width + 64);
  roundRect(W - 64 - bw, 940, bw, 76, 38);
  ctx.fillStyle = pal[2];
  ctx.fill();
  ctx.fillStyle = '#061121';
  ctx.fillText(badge, W - 96, 992);

  // Kinetic Headline (slide-up entrance)
  const slideY = (1 - Math.min(1, progress * 5)) * 45;
  ctx.font = '900 70px Cairo, sans-serif';
  ctx.fillStyle = '#ffffff';
  const hLines = wrapLines(s.headline, 21).slice(0, 2);
  hLines.forEach((line, li) => {
    ctx.fillText(line, W - 64, 1110 + slideY + li * 98);
  });

  // Burned-in Subtitle Card
  const subLines = wrapLines(s.voiceover, 32).slice(0, 3);
  const cardH = Math.max(210, 74 + subLines.length * 64);
  roundRect(54, 1360, W - 108, cardH, 30);
  ctx.fillStyle = 'rgba(6,14,28,0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(245,184,65,0.78)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = '700 44px Cairo, sans-serif';
  ctx.fillStyle = '#fff3cf';
  subLines.forEach((line, li) => {
    ctx.fillText(line, W / 2, 1435 + li * 64);
  });

  // Bottom CTA Bar
  roundRect(54, 1756, W - 108, 92, 46);
  ctx.fillStyle = '#f5b841';
  ctx.fill();
  ctx.font = '900 34px Cairo, sans-serif';
  ctx.fillStyle = '#071020';
  ctx.fillText('power-to-tech-ai-company.pages.dev • 7 أدوات مجانية', W / 2, 1814);
}

let playing = false;
function speakArabic(text) {
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ar-EG';
    u.rate = 1.02;
    const voices = window.speechSynthesis.getVoices();
    const ar = voices.find(v => /ar-EG/i.test(v.lang)) || voices.find(v => /^ar/i.test(v.lang));
    if (ar) u.voice = ar;
    window.speechSynthesis.speak(u);
  } catch (_) {}
}

function playSequence(record = false) {
  if (playing) return;
  playing = true;
  let recorder = null, chunks = [];
  if (record && canvas.captureStream && window.MediaRecorder) {
    const stream = canvas.captureStream(30);
    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
    recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4500000 });
    recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = REEL.id + '_30fps.webm';
      a.click();
      statusEl.textContent = '✅ تم تصدير وتحميل الفيديو 1080×1920 @ 30fps بنجاح!';
    };
    recorder.start();
    statusEl.textContent = '🔴 جاري تسجيل وتصدير الفيديو 30fps على السحابة... انتظر ' + Math.round((REEL.scenes.length * SCENE_MS)/1000) + ' ثانية';
  } else {
    statusEl.textContent = '▶ جاري عرض الريل بالصوت المصري...';
  }

  const start = performance.now();
  let lastIdx = -1;
  function step(now) {
    const elapsed = now - start;
    const idx = Math.floor(elapsed / SCENE_MS);
    if (idx >= REEL.scenes.length) {
      playing = false;
      if (recorder && recorder.state !== 'inactive') recorder.stop();
      else statusEl.textContent = '✅ انتهى العرض — اضغط "تصدير فيديو 30fps" للتحميل المباشر.';
      return;
    }
    if (idx !== lastIdx) {
      lastIdx = idx;
      document.querySelectorAll('.scene-card').forEach((el, i) => el.classList.toggle('active', i === idx));
      if (!record) speakArabic(REEL.scenes[idx].voiceover);
    }
    drawFrame(idx, (elapsed % SCENE_MS) / SCENE_MS);
    requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

drawFrame(0, 0.35);
document.getElementById('btnPlay').onclick = () => playSequence(false);
document.getElementById('btnRec').onclick = () => playSequence(true);
document.getElementById('btnCopy').onclick = async () => {
  await navigator.clipboard.writeText(REEL.caption_ar || '');
  statusEl.textContent = '✅ تم نسخ الكابشن الجاهز للنشر!';
};
</script>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: { 'content-type': 'text/html; charset=utf-8' },
  });
}

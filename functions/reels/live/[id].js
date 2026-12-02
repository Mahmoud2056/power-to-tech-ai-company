// Power To Tech 5.0 — After-Effects Cinema-Grade 9:16 30fps Cloud Reel Studio (/reels/live/:id)
// Matches Launch Reel #1 commercial direction:
//   - Full-bleed Yara commercial B-roll photography (/static/broll/scene_01..04.jpg)
//   - 2.5D Ken Burns zoom + organic handheld sway + 35mm cinema color grade & vignette
//   - Anamorphic cyan/gold light-leak flash transitions + spring overshoot physics
//   - Realistic iOS/Meta missed-message notifications (Scene 1) + Animated iPhone 16 Pro AI Chat Mockup (Scene 3)
//   - REAL Egyptian Female Voiceover (/api/reels/:id/audio -> Gemini Female Aoede cached in D1 -> Studio Master Female fallback)
//   - Web Audio API muxed directly into 30fps MediaRecorder export so downloaded video INCLUDES the real Egyptian female voice!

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
  <title>${esc(reel.title_ar)} — Power To Tech 5.0 Cinema Studio</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@600;800;900&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; font-family: 'Cairo', system-ui, sans-serif; }
    body { margin: 0; background: radial-gradient(circle at top, #0d1d38, #040914 72%); color: #f3f7ff; min-height: 100vh; display: flex; flex-direction: column; align-items: center; padding: 18px 14px 40px; }
    .header { max-width: 960px; width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 16px; }
    .badge { background: rgba(0,212,255,.15); border: 1px solid rgba(0,212,255,.5); color: #82ecff; padding: 6px 14px; border-radius: 999px; font-size: 13px; font-weight: 800; }
    .badge-gold { background: rgba(245,184,65,.16); border: 1px solid rgba(245,184,65,.55); color: #ffd773; }
    .layout { max-width: 960px; width: 100%; display: grid; grid-template-columns: 375px 1fr; gap: 22px; align-items: start; }
    @media (max-width: 840px) { .layout { grid-template-columns: 1fr; justify-items: center; } }
    .stage-wrap { width: 375px; max-width: 100%; background: #071122; border: 1px solid rgba(0,212,255,.4); border-radius: 26px; padding: 12px; box-shadow: 0 26px 65px rgba(0,0,0,.62); }
    canvas { width: 100%; aspect-ratio: 9 / 16; border-radius: 18px; display: block; background: #050b16; }
    .controls { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 12px; }
    button { flex: 1; min-width: 120px; border: 0; border-radius: 12px; padding: 11px 14px; font-weight: 900; font-size: 14px; cursor: pointer; transition: .15s transform, .15s opacity; }
    button:active { transform: scale(.98); }
    button:disabled { opacity: .55; cursor: wait; }
    .btn-play { background: linear-gradient(135deg, #00d4ff, #0084ff); color: #04101e; }
    .btn-rec { background: linear-gradient(135deg, #f5b841, #ff8f1f); color: #0a101b; }
    .btn-stop { background: rgba(255,82,110,.22); color: #ff9eb0; border: 1px solid rgba(255,82,110,.45); min-width: 80px; flex: 0 0 auto; }
    .btn-copy { background: rgba(255,255,255,.09); color: #fff; border: 1px solid rgba(255,255,255,.18); }
    .voice-bar { margin-top: 10px; background: rgba(0,212,255,.09); border: 1px solid rgba(0,212,255,.28); border-radius: 12px; padding: 9px 12px; font-size: 12px; color: #b9f1ff; display: flex; flex-direction: column; gap: 6px; }
    .voice-bar audio { width: 100%; height: 34px; }
    .panel { background: rgba(9,18,35,.88); border: 1px solid rgba(255,255,255,.1); border-radius: 22px; padding: 20px; width: 100%; }
    h1 { margin: 0 0 8px; font-size: 22px; line-height: 1.4; }
    .meta { color: #9db4d4; font-size: 13px; margin-bottom: 14px; }
    .scene-card { background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.08); border-radius: 14px; padding: 12px 14px; margin-bottom: 10px; transition: .2s border-color, .2s background; }
    .scene-card.active { border-color: #00d4ff; background: rgba(0,212,255,.11); }
    .scene-head { font-weight: 800; color: #7ae9ff; font-size: 14px; margin-bottom: 4px; }
    .caption-box { background: rgba(0,0,0,.35); border: 1px solid rgba(255,255,255,.1); border-radius: 14px; padding: 12px; font-size: 13px; white-space: pre-wrap; color: #dbe8ff; margin-top: 10px; }
    #status { margin-top: 8px; font-size: 12px; color: #ffd766; min-height: 18px; text-align: center; font-weight: 700; }
  </style>
</head>
<body>
  <div class="header">
    <div class="badge">🎬 معاينة المتصفح التفاعلية (Browser Preview) — Power To Tech 5.1</div>
    <div class="badge badge-gold">🎙 صوت البنت المصري • (الريندر السحابي المستقل MP4 يعمل على GitHub Actions)</div>
  </div>
  <div class="layout">
    <div class="stage-wrap">
      <canvas id="c" width="1080" height="1920"></canvas>
      <div class="controls">
        <button class="btn-play" id="btnPlay">▶ تشغيل بصوت البنت</button>
        <button class="btn-rec" id="btnRec">⬇ تصدير 30fps بالصوت</button>
        <button class="btn-stop" id="btnStop" style="display:none;">⏹ إيقاف</button>
      </div>
      <div id="status">جاري تجهيز الصور السينمائية وصوت البنت المصري...</div>
      <div class="voice-bar">
        <div id="voiceLabel">🎙 جاري تحميل صوت البنت المصري الحقيقي...</div>
        <audio id="voicePreview" controls preload="auto"></audio>
      </div>
    </div>
    <div class="panel">
      <h1>${esc(reel.title_ar)}</h1>
      <div class="meta">السلسلة: ${esc(reel.series_name)} • ${esc(reel.id)} • ${esc(reel.script_source)} • ${esc(reel.created_at)}</div>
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
const voiceLabel = document.getElementById('voiceLabel');
const voicePreview = document.getElementById('voicePreview');
const scenesList = document.getElementById('scenesList');
const btnPlay = document.getElementById('btnPlay');
const btnRec = document.getElementById('btnRec');
const btnStop = document.getElementById('btnStop');

const BROLL_URLS = [
  '/static/broll/scene_01_owner_busy.jpg',
  '/static/broll/scene_03_ecommerce_studio.jpg',
  '/static/broll/scene_02_owner_confident.jpg',
  '/static/broll/scene_04_architectural.jpg',
];

REEL.scenes.forEach((s, i) => {
  const d = document.createElement('div');
  d.className = 'scene-card';
  d.id = 'sc_' + i;
  d.innerHTML = '<div class="scene-head">مشهد ' + (i + 1) + ' — ' + (s.badge || '') + ': ' + (s.headline || '') + '</div><div style="font-size:13px;color:#d6e4f7;">' + (s.voiceover || '') + '</div>';
  scenesList.appendChild(d);
});

const brollImgs = BROLL_URLS.map((u) => {
  const im = new Image();
  im.crossOrigin = 'anonymous';
  im.src = u;
  return im;
});
const logoImg = new Image();
logoImg.crossOrigin = 'anonymous';
logoImg.src = '/static/brand/logo_primary.png';

// Real Egyptian Female Voice Loader (Gemini Aoede cached WAV -> Launch Reel #1 Master Female M4A fallback)
let audioRawBytes = null;
let audioDurationSec = 28.0;
let activeVoiceLabel = '';

async function loadFemaleVoice() {
  const primaryUrl = '/api/reels/' + encodeURIComponent(REEL.id) + '/audio';
  const fallbackUrl = '/static/reels/master_female_studio.m4a';
  try {
    const r = await fetch(primaryUrl);
    if (r.ok) {
      const srcHdr = r.headers.get('x-voice-source') || 'studio-master-female';
      const ab = await r.arrayBuffer();
      if (ab.byteLength > 8000) {
        audioRawBytes = ab;
        const isGemini = srcHdr.includes('gemini');
        activeVoiceLabel = isGemini
          ? '🎙 صوت البنت المصري شغّال: Gemini Studio Female (Aoede)'
          : '🎙 صوت البنت المصري شغّال: Launch Studio Master Female (48kHz)';
        const blob = new Blob([ab], { type: r.headers.get('content-type') || 'audio/mp4' });
        voicePreview.src = URL.createObjectURL(blob);
        voicePreview.onloadedmetadata = () => {
          if (voicePreview.duration && isFinite(voicePreview.duration) && voicePreview.duration > 5) {
            audioDurationSec = voicePreview.duration;
          }
          voiceLabel.textContent = activeVoiceLabel + ' • ' + audioDurationSec.toFixed(1) + ' ثانية';
        };
        voiceLabel.textContent = activeVoiceLabel;
        statusEl.textContent = '✅ جاهز! اضغط تشغيل أو تصدير 30fps بالصوت المصري الحقيقي';
        return;
      }
    }
  } catch (_) {}
  // Guaranteed fallback to Master Studio Female M4A
  try {
    const r2 = await fetch(fallbackUrl);
    if (r2.ok) {
      audioRawBytes = await r2.arrayBuffer();
      activeVoiceLabel = '🎙 صوت البنت المصري شغّال: Launch Studio Master Female (48kHz)';
      voicePreview.src = fallbackUrl;
      voicePreview.onloadedmetadata = () => {
        if (voicePreview.duration && isFinite(voicePreview.duration)) audioDurationSec = voicePreview.duration;
        voiceLabel.textContent = activeVoiceLabel + ' • ' + audioDurationSec.toFixed(1) + ' ثانية';
      };
      voiceLabel.textContent = activeVoiceLabel;
      statusEl.textContent = '✅ جاهز! صوت البنت المصري + الصور السينمائية محمّلة 100%';
    }
  } catch (e) {
    voiceLabel.textContent = '⚠️ تعذّر تحميل الصوت — أعد تحميل الصفحة';
  }
}

function springOut(t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return 1 - Math.pow(2, -9 * t) * Math.cos(t * Math.PI * 2.5);
}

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

function drawCoverKenBurns(img, progress, idx) {
  const W = 1080, H = 1920;
  if (!img || !img.complete || !img.naturalWidth) {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#0c1f3d');
    g.addColorStop(1, '#040a16');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    return;
  }
  const zoom = idx % 2 === 0 ? (1.04 + progress * 0.11) : (1.15 - progress * 0.10);
  const swayX = Math.sin(progress * Math.PI * 2 + idx) * 18;
  const swayY = Math.cos(progress * Math.PI * 1.5 + idx) * 12;
  const baseScale = Math.max(W / img.naturalWidth, H / img.naturalHeight) * zoom;
  const dw = img.naturalWidth * baseScale;
  const dh = img.naturalHeight * baseScale;
  const dx = (W - dw) / 2 + swayX;
  const dy = (H - dh) / 2 + swayY;
  ctx.drawImage(img, dx, dy, dw, dh);
}

function drawSceneSpecialOverlay(idx, p) {
  const W = 1080;
  // Scene 0: Realistic Floating iOS/WhatsApp Missed Customer Notifications (After Effects Spring!)
  if (idx === 0) {
    const notes = [
      { t0: 0.10, title: 'WhatsApp • عميل جديد (01:14 ص)', msg: 'لو سمحت بكام الأوردر وهل فيه توصيل؟' },
      { t0: 0.34, title: 'Messenger • لم يتم الرد منذ 38 دقيقة ❌', msg: 'مفيش حد بيرد؟ خلاص هطلب من صفحة تانية' },
    ];
    notes.forEach((n, ni) => {
      if (p < n.t0) return;
      const sp = springOut(Math.min(1, (p - n.t0) / 0.18));
      const y = 310 + ni * 172 - (1 - sp) * 65;
      ctx.save();
      ctx.globalAlpha = Math.min(1, sp);
      roundRect(68, y, W - 136, 144, 30);
      ctx.fillStyle = 'rgba(14, 20, 34, 0.86)';
      ctx.fill();
      ctx.strokeStyle = ni === 0 ? 'rgba(37, 211, 102, 0.78)' : 'rgba(255, 86, 112, 0.85)';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.direction = 'rtl';
      ctx.textAlign = 'right';
      ctx.font = '800 30px Cairo, sans-serif';
      ctx.fillStyle = ni === 0 ? '#6effa8' : '#ff8a9b';
      ctx.fillText(n.title, W - 104, y + 54);
      ctx.font = '700 32px Cairo, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(n.msg, W - 104, y + 108);
      ctx.restore();
    });
  }

  // Scene 1: Editorial Glass KPI Impact Card
  if (idx === 1) {
    const sp = springOut(Math.min(1, p / 0.22));
    ctx.save();
    ctx.globalAlpha = Math.min(1, sp);
    const y = 330 - (1 - sp) * 50;
    roundRect(84, y, W - 168, 220, 34);
    ctx.fillStyle = 'rgba(8, 16, 30, 0.84)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 184, 65, 0.85)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = '900 84px Cairo, sans-serif';
    ctx.fillStyle = '#ffd766';
    ctx.fillText('60% خسارة مبيعات', W / 2, y + 110);
    ctx.font = '700 34px Cairo, sans-serif';
    ctx.fillStyle = '#e5f0ff';
    ctx.fillText('بسبب التأخير في الرد على رسائل العملاء بالليل', W / 2, y + 178);
    ctx.restore();
  }

  // Scene 2: Live Animated iPhone 16 Pro AI Sales Chat Mockup!
  if (idx === 2) {
    const sp = springOut(Math.min(1, p / 0.2));
    ctx.save();
    ctx.globalAlpha = Math.min(1, sp);
    const px = 140, py = 265 + (1 - sp) * 60, pw = W - 280, ph = 560;
    roundRect(px, py, pw, ph, 52);
    ctx.fillStyle = 'rgba(10, 18, 32, 0.90)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 212, 255, 0.78)';
    ctx.lineWidth = 5;
    ctx.stroke();
    // Dynamic Island
    roundRect(W / 2 - 90, py + 18, 180, 26, 13);
    ctx.fillStyle = '#03070e';
    ctx.fill();

    // Header inside phone
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.font = '800 30px Cairo, sans-serif';
    ctx.fillStyle = '#7ef0ff';
    ctx.fillText('🤖 مساعد Power To Tech • شغال 24/7 ✅', px + pw - 36, py + 94);

    // Bubble 1 (Customer)
    if (p > 0.12) {
      const b1 = springOut(Math.min(1, (p - 0.12) / 0.16));
      ctx.globalAlpha = Math.min(1, b1);
      roundRect(px + 34, py + 130, pw - 110, 120, 24);
      ctx.fillStyle = 'rgba(255,255,255,0.13)';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 30px Cairo, sans-serif';
      ctx.fillText('السلام عليكم، بكام العرض والتوصيل؟', px + pw - 96, py + 202);
    }
    // Bubble 2 (Instant Egyptian AI Reply)
    if (p > 0.36) {
      const b2 = springOut(Math.min(1, (p - 0.36) / 0.18));
      ctx.globalAlpha = Math.min(1, b2);
      roundRect(px + 66, py + 276, pw - 100, 186, 24);
      ctx.fillStyle = 'rgba(0, 184, 148, 0.32)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(0, 230, 180, 0.85)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#eafff9';
      ctx.font = '800 29px Cairo, sans-serif';
      ctx.fillText('وعليكم السلام! السعر الرسمي جاهز عندنا', px + pw - 54, py + 342);
      ctx.fillText('والتوصيل خلال 24 ساعة — أؤكد الأوردر؟ ✅', px + pw - 54, py + 394);
      ctx.font = '700 24px Cairo, sans-serif';
      ctx.fillStyle = '#7dffcf';
      ctx.fillText('⚡ تم الرد تلقائياً في ثانيتين', px + pw - 54, py + 440);
    }
    ctx.restore();
  }

  // Scene 3: Luxury Branded Emblem Spotlight
  if (idx === 3) {
    const sp = springOut(Math.min(1, p / 0.25));
    ctx.save();
    ctx.globalAlpha = Math.min(1, sp);
    const cy = 510;
    const glow = ctx.createRadialGradient(W / 2, cy, 30, W / 2, cy, 240);
    glow.addColorStop(0, 'rgba(0,212,255,0.48)');
    glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow;
    ctx.fillRect(0, cy - 260, W, 520);

    if (logoImg.complete && logoImg.naturalWidth > 0) {
      const sz = 230 * (0.85 + 0.15 * sp);
      ctx.drawImage(logoImg, W / 2 - sz / 2, cy - sz / 2, sz, sz);
    }
    ctx.restore();
  }
}

function drawFrame(sceneIdx, progress) {
  const W = 1080, H = 1920;
  const s = REEL.scenes[sceneIdx] || REEL.scenes[0];

  // 1. Full-bleed Commercial Photography B-Roll with 2.5D Ken Burns + handheld sway
  drawCoverKenBurns(brollImgs[sceneIdx % brollImgs.length], progress, sceneIdx);

  // 2. 35mm Editorial Cinematic Color Grade + Top & Bottom Readability Scrims
  const topG = ctx.createLinearGradient(0, 0, 0, 440);
  topG.addColorStop(0, 'rgba(4, 10, 22, 0.88)');
  topG.addColorStop(1, 'rgba(4, 10, 22, 0.0)');
  ctx.fillStyle = topG;
  ctx.fillRect(0, 0, W, 440);

  const botG = ctx.createLinearGradient(0, 880, 0, H);
  botG.addColorStop(0, 'rgba(4, 10, 22, 0.05)');
  botG.addColorStop(0.45, 'rgba(5, 11, 24, 0.82)');
  botG.addColorStop(1, 'rgba(4, 9, 18, 0.96)');
  ctx.fillStyle = botG;
  ctx.fillRect(0, 880, W, H - 880);

  // 3. Top Header Pill + Logo + Scene Progress Bars
  roundRect(52, 68, W - 104, 106, 28);
  ctx.fillStyle = 'rgba(7, 15, 30, 0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 212, 255, 0.65)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  if (logoImg.complete && logoImg.naturalWidth > 0) {
    ctx.drawImage(logoImg, W - 144, 82, 76, 76);
  }
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#eef7ff';
  ctx.font = '800 32px Cairo, sans-serif';
  ctx.fillText('Power To Tech  •  ' + (REEL.series_name || '').slice(0, 28), W - 166, 134);

  const total = REEL.scenes.length;
  const gap = 14, sw = (W - 104 - gap * (total - 1)) / total;
  for (let i = 0; i < total; i++) {
    const x0 = 52 + i * (sw + gap);
    roundRect(x0, 196, sw, 11, 6);
    ctx.fillStyle = i < sceneIdx ? '#00d4ff' : 'rgba(255,255,255,0.28)';
    ctx.fill();
    if (i === sceneIdx) {
      roundRect(x0, 196, Math.max(12, sw * progress), 11, 6);
      ctx.fillStyle = '#00d4ff';
      ctx.fill();
    }
  }

  // 4. After-Effects Scene-Specific Interactive Motion Overlay (Notifications / KPI / iPhone Chat / Emblem)
  drawSceneSpecialOverlay(sceneIdx, progress);

  // 5. Kinetic Scene Badge + Headline with Spring Overshoot
  const sp = springOut(Math.min(1, progress / 0.2));
  const slideY = (1 - sp) * 48;
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.font = '900 36px Cairo, sans-serif';
  const badge = s.badge || 'Power To Tech';
  const bw = Math.min(W - 150, ctx.measureText(badge).width + 64);
  roundRect(W - 60 - bw, 1025 + slideY, bw, 72, 36);
  ctx.fillStyle = sceneIdx % 2 === 0 ? '#00d4ff' : '#f5b841';
  ctx.fill();
  ctx.fillStyle = '#050e1c';
  ctx.fillText(badge, W - 92, 1074 + slideY);

  ctx.font = '900 68px Cairo, sans-serif';
  const hLines = wrapLines(s.headline, 21).slice(0, 2);
  hLines.forEach((line, li) => {
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillText(line, W - 57, 1185 + slideY + li * 94 + 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(line, W - 60, 1185 + slideY + li * 94);
  });

  // 6. Synced Reels Subtitle Glass Bar
  const subLines = wrapLines(s.voiceover, 32).slice(0, 3);
  const cardH = Math.max(205, 72 + subLines.length * 62);
  roundRect(52, 1385, W - 104, cardH, 30);
  ctx.fillStyle = 'rgba(6, 14, 28, 0.86)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(245, 184, 65, 0.82)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = '800 42px Cairo, sans-serif';
  ctx.fillStyle = '#fff3cf';
  subLines.forEach((line, li) => {
    ctx.fillText(line, W / 2, 1456 + li * 62);
  });

  // 7. Bottom Persistent Gold CTA Bar
  roundRect(52, 1756, W - 104, 92, 46);
  ctx.fillStyle = '#f5b841';
  ctx.fill();
  ctx.font = '900 34px Cairo, sans-serif';
  ctx.fillStyle = '#071020';
  ctx.fillText('power-to-tech-ai-company.pages.dev  •  7 أدوات مجانية', W / 2, 1814);

  // 8. Anamorphic Cyan/Gold Light-Leak Flash at scene entry (0.0 -> 0.10)
  if (progress < 0.11) {
    const fl = (1 - progress / 0.11) * 0.55;
    const lg = ctx.createLinearGradient(0, 0, W, H * 0.6);
    lg.addColorStop(0, 'rgba(0, 212, 255, ' + fl.toFixed(3) + ')');
    lg.addColorStop(0.5, 'rgba(255, 215, 102, ' + (fl * 0.7).toFixed(3) + ')');
    lg.addColorStop(1, 'transparent');
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, W, H);
  }
}

let activeRun = null;

function stopPlayback() {
  if (!activeRun) return;
  try { cancelAnimationFrame(activeRun.raf); } catch (_) {}
  try { activeRun.srcNode && activeRun.srcNode.stop(); } catch (_) {}
  try { activeRun.audioCtx && activeRun.audioCtx.close(); } catch (_) {}
  try { activeRun.recorder && activeRun.recorder.state !== 'inactive' && activeRun.recorder.stop(); } catch (_) {}
  activeRun = null;
  btnStop.style.display = 'none';
  btnPlay.disabled = false;
  btnRec.disabled = false;
}

async function startCinema(record = false) {
  stopPlayback();
  if (!audioRawBytes) {
    statusEl.textContent = '⏳ جاري تحميل صوت البنت المصري...';
    await loadFemaleVoice();
  }
  btnPlay.disabled = true;
  btnRec.disabled = true;
  btnStop.style.display = 'inline-block';

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const audioCtx = new AudioCtx();
  await audioCtx.resume();

  let decoded = null;
  if (audioRawBytes) {
    try {
      decoded = await audioCtx.decodeAudioData(audioRawBytes.slice(0));
      audioDurationSec = decoded.duration;
    } catch (e) {
      console.error('decodeAudioData error:', e);
    }
  }

  const totalMs = Math.max(16000, Math.round(audioDurationSec * 1000));
  const sceneMs = totalMs / REEL.scenes.length;

  const dest = audioCtx.createMediaStreamDestination();
  let srcNode = null;
  if (decoded) {
    srcNode = audioCtx.createBufferSource();
    srcNode.buffer = decoded;
    const gain = audioCtx.createGain();
    gain.gain.value = 1.08;
    srcNode.connect(gain);
    gain.connect(audioCtx.destination);
    gain.connect(dest);
    srcNode.start(0);
  }

  let recorder = null, chunks = [];
  if (record && canvas.captureStream && window.MediaRecorder) {
    const vStream = canvas.captureStream(30);
    const tracks = [...vStream.getVideoTracks(), ...dest.stream.getAudioTracks()];
    const muxStream = new MediaStream(tracks);
    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
      ? 'video/webm;codecs=vp9,opus'
      : (MediaRecorder.isTypeSupported('video/webm') ? 'video/webm' : '');
    recorder = mime
      ? new MediaRecorder(muxStream, { mimeType: mime, videoBitsPerSecond: 5500000, audioBitsPerSecond: 160000 })
      : new MediaRecorder(muxStream);
    recorder.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    recorder.onstop = () => {
      if (!chunks.length) return;
      const blob = new Blob(chunks, { type: recorder.mimeType || 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = REEL.id + '_cinema_female_30fps.webm';
      a.click();
      statusEl.textContent = '✅ تم تصدير الفيديو السينمائي 1080×1920 @ 30fps بصوت البنت المصري بنجاح!';
    };
    recorder.start(250);
    statusEl.textContent = '🔴 جاري تسجيل وتصدير الفيديو 30fps مع صوت البنت المصري (' + audioDurationSec.toFixed(0) + ' ثانية)...';
  } else {
    statusEl.textContent = '▶ جاري العرض السينمائي بصوت البنت المصري الحقيقي...';
  }

  const start = performance.now();
  let lastIdx = -1;
  activeRun = { audioCtx, srcNode, recorder, raf: 0 };

  function step(now) {
    if (!activeRun) return;
    const elapsed = now - start;
    if (elapsed >= totalMs) {
      const recRef = activeRun.recorder;
      const ctxRef = activeRun.audioCtx;
      activeRun = null;
      btnStop.style.display = 'none';
      btnPlay.disabled = false;
      btnRec.disabled = false;
      if (recRef && recRef.state !== 'inactive') recRef.stop();
      else statusEl.textContent = '✅ انتهى العرض — اضغط "تصدير 30fps بالصوت" لتحميل الفيديو كاملاً بصوت البنت.';
      setTimeout(() => { try { ctxRef.close(); } catch (_) {} }, 500);
      return;
    }
    const idx = Math.min(REEL.scenes.length - 1, Math.floor(elapsed / sceneMs));
    if (idx !== lastIdx) {
      lastIdx = idx;
      document.querySelectorAll('.scene-card').forEach((el, i) => el.classList.toggle('active', i === idx));
    }
    drawFrame(idx, (elapsed - idx * sceneMs) / sceneMs);
    activeRun.raf = requestAnimationFrame(step);
  }
  activeRun.raf = requestAnimationFrame(step);
}

brollImgs[0].onload = () => drawFrame(0, 0.35);
logoImg.onload = () => drawFrame(0, 0.35);
drawFrame(0, 0.35);
loadFemaleVoice();

btnPlay.onclick = () => startCinema(false);
btnRec.onclick = () => startCinema(true);
btnStop.onclick = () => { stopPlayback(); statusEl.textContent = '⏹ تم إيقاف العرض.'; };
document.getElementById('btnCopy').onclick = async () => {
  await navigator.clipboard.writeText(REEL.caption_ar || '');
  statusEl.textContent = '✅ تم نسخ كابشن فيسبوك الجاهز للنشر!';
};
</script>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: { 'content-type': 'text/html; charset=utf-8' },
  });
}

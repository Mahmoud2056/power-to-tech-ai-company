#!/usr/bin/env python3
"""
Power To Tech 5.0 — Autonomous 24/7 Cloud Video Studio (EMP-011 Fares + EMP-009 Nour + EMP-010 Yara + EMP-012 Jana)
Renders broadcast-grade 1080x1920 30fps H.264 Egyptian Arabic marketing Reels 100% on the cloud (GitHub Actions ubuntu-latest, 0 EGP).
Features:
  1. Live Gemini 3.5 Flash Lite Egyptian Arabic 4-scene Reel script generator (rotating across our 5 Branded Egyptian Series)
  2. Natural Egyptian Arabic neural voiceover via edge-tts (ar-EG-SalmaNeural / ar-EG-ShakirNeural, 0 EGP)
  3. Proper RTL Arabic typography via Pillow + arabic-reshaper + python-bidi (zero broken letters)
  4. Smooth 30fps Ken Burns motion over Yara's real commercial B-roll photography + subtle copyright-free ambient music bed
  5. Automatic delivery of the finished 30fps MP4 directly to Founder's Telegram (@PowerToTech5ControlBot)
     + optional direct upload to Power2Tech Facebook Page via official Meta Graph API v22.0
"""

from __future__ import annotations

import asyncio
import datetime
import json
import os
import shutil
import subprocess
import sys
import textwrap
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageFilter, ImageFont

try:
    import arabic_reshaper
    from bidi.algorithm import get_display
except ImportError:
    arabic_reshaper = None
    get_display = None

ROOT = Path(__file__).resolve().parents[1]
BROLL_DIR = ROOT / "video_studio" / "broll"
LOGO_PATH = ROOT / "brand" / "logo_primary.png"
OUT_DIR = Path(os.environ.get("CLOUD_VIDEO_OUT_DIR", str(ROOT / "cloud_video_studio" / "out")))

SERIES_FALLBACKS = [
    {
        "series_name": "سلسلة: ليه بتخسر عملاء بالليل؟",
        "title_ar": "إزاي تحوّل رسائل بالليل لطلبات مؤكدة تلقائياً",
        "caption_ar": (
            "العميل في مصر بيسأل الساعة 1 بالليل… ولو مردّتش خلال 5 دقايق بيكلم المنافس! 💡\n\n"
            "في Power To Tech بنجهّزلك مساعد مبيعات ذكي باللهجة المصرية + خطة محتوى 30 يوم بـ 0 تعقيد.\n"
            "جرّب الـ 7 أدوات المجانية لأصحاب المشاريع في مصر دلوقتي:\n"
            "https://power-to-tech-ai-company.pages.dev/\n\n"
            "اكتب «ديمو» في التعليقات وهنجهّزلك نموذج مجاني باسم مشروعك 👇\n"
            "#PowerToTech #تسويق_رقمي #مشاريع_مصر #ذكاء_اصطناعي"
        ),
        "scenes": [
            {
                "broll": "scene_01_owner_busy.jpg",
                "badge": "الحقيقة الصعبة",
                "headline": "العميل بيسأل بالليل… وإنت قافل!",
                "voiceover": "تخيّل إن نص عملاء صفحتك في مصر بيبعتوا رسايل بعد الساعة عشرة بالليل، ولما محدش يرد عليهم بيروحوا للمنافس فوراً.",
            },
            {
                "broll": "scene_03_ecommerce_studio.jpg",
                "badge": "المشكلة اليومية",
                "headline": "رد متأخر = مبيعات ضايعة كل يوم",
                "voiceover": "السؤال عن السعر والمقاسات والتوصيل بيتكرر ميت مرة في اليوم، والتأخير في الرد بيضيع عليك آلاف الجنيهات كل شهر.",
            },
            {
                "broll": "scene_02_owner_confident.jpg",
                "badge": "الحل الذكي",
                "headline": "مساعد مبيعات مصري شغال 24 ساعة",
                "voiceover": "مع باور تو تيك، بنجهزلك مساعد مبيعات ذكي بيتكلم مصري طبيعي، يرد بالأسعار الرسمية فقط ويسجل الأوردر وإنت مرتاح.",
            },
            {
                "broll": "scene_04_architectural.jpg",
                "badge": "ابدأ مجاناً",
                "headline": "7 أدوات مجانية لمشروعك دلوقتي",
                "voiceover": "ادخل دلوقتي على موقع باور تو تيك وجرّب السبع أدوات المجانية لأصحاب المشاريع، واكتب ديمو في التعليقات لنموذج مجاني باسم مشروعك.",
            },
        ],
    },
    {
        "series_name": "سلسلة: 3 أخطاء في صفحات المشاريع",
        "title_ar": "3 أخطاء بتوقف مبيعات صفحتك على فيسبوك",
        "caption_ar": (
            "عندك تفاعل ومشاهدات… بس مفيش مبيعات حقيقية؟ ❌\n\n"
            "شوف الـ 3 أخطاء اللي بيقع فيها أغلب أصحاب المطاعم والمتاجر في مصر وإزاي تصلّحهم النهارده.\n"
            "قيّم صفحتك مجاناً في 30 ثانية عبر موقع Power To Tech:\n"
            "https://power-to-tech-ai-company.pages.dev/\n\n"
            "اكتب اسم نشاطك في التعليقات وهنقولك أول خطوة تضاعف بيها استفساراتك 👇\n"
            "#PowerToTech #مبيعات #ريادة_أعمال_مصر #سوشيال_ميديا"
        ),
        "scenes": [
            {
                "broll": "scene_01_owner_busy.jpg",
                "badge": "تشخيص سريع",
                "headline": "تفاعل موجود… بس فين المبيعات؟",
                "voiceover": "لو صفحتك بتجيب لايكات ومشاهدات، بس الرسائل والطلبات قليلة، فالمشكلة غالباً في ثلاث أخطاء بسيطة جداً.",
            },
            {
                "broll": "scene_03_ecommerce_studio.jpg",
                "badge": "الخطأ الأكبر",
                "headline": "بوستات بدون خطوة واضحة للطلب",
                "voiceover": "أول خطأ إن البوست مفهوش سعر واضح ولا دعوة مباشرة للرسائل، وتاني خطأ إنك بتتأخر في الرد على أول استفسار.",
            },
            {
                "broll": "scene_02_owner_confident.jpg",
                "badge": "نظام باور تو تيك",
                "headline": "محتوى مصري + رد فوري منظم",
                "voiceover": "في باور تو تيك بنبني لك جدول محتوى شهري مصري كامل ومعاه نظام رد تلقائي ومتابعة منظمة تحول الاستفسارات لعملاء حقيقيين.",
            },
            {
                "broll": "scene_04_architectural.jpg",
                "badge": "تقييم مجاني",
                "headline": "قيّم صفحتك في 30 ثانية مجاناً",
                "voiceover": "ادخل على موقع باور تو تيك دلوقتي، استخدم أداة تقييم الصفحة المجانية، واعرف بالظبط إيه اللي ناقص مشروعك عشان تبيع أكتر.",
            },
        ],
    },
]


def shape_ar(text: str) -> str:
    if not text:
        return ""
    if arabic_reshaper and get_display:
        return get_display(arabic_reshaper.reshape(text))
    return text


def wrap_arabic_lines(text: str, max_chars: int = 26) -> list[str]:
    words = text.strip().split()
    lines: list[str] = []
    cur = ""
    for w in words:
        candidate = f"{cur} {w}".strip()
        if len(candidate) <= max_chars or not cur:
            cur = candidate
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def find_arabic_font(bold: bool = True) -> str:
    candidates = [
        "/usr/share/fonts/truetype/noto/NotoSansArabic-Bold.ttf",
        "/usr/share/fonts/truetype/noto/NotoKufiArabic-Bold.ttf",
        "/usr/share/fonts/opentype/noto/NotoSansArabic-Bold.ttf",
        "/usr/share/fonts/truetype/noto/NotoNaskhArabic-Bold.ttf",
        "/usr/share/fonts/truetype/noto/NotoSansArabic-Regular.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
        "/System/Library/Fonts/GeezaPro.ttc",
    ] if bold else [
        "/usr/share/fonts/truetype/noto/NotoSansArabic-Regular.ttf",
        "/usr/share/fonts/truetype/noto/NotoKufiArabic-Regular.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/System/Library/Fonts/GeezaPro.ttc",
    ]
    for c in candidates:
        if Path(c).exists():
            return c
    # Download NotoSansArabic-Bold.ttf as clean fallback if missing
    dl_path = OUT_DIR / "NotoSansArabic-Bold.ttf"
    if not dl_path.exists():
        OUT_DIR.mkdir(parents=True, exist_ok=True)
        url = "https://github.com/google/fonts/raw/main/ofl/notosansarabic/NotoSansArabic%5Bwdth%2Cwght%5D.ttf"
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "PowerToTech-VideoStudio/5.0"})
            with urllib.request.urlopen(req, timeout=20) as r:
                dl_path.write_bytes(r.read())
            return str(dl_path)
        except Exception:
            pass
    return candidates[-1]


def generate_script_with_gemini(topic: str) -> dict[str, Any]:
    day_idx = datetime.datetime.now(datetime.timezone.utc).timetuple().tm_yday
    fallback = SERIES_FALLBACKS[day_idx % len(SERIES_FALLBACKS)]
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        return fallback

    prompt = f"""أنت فارس (EMP-011 مدير إنتاج الفيديو) ونور (EMP-009 كاتبة محتوى) في شركة Power To Tech مصر.
اكتب سكريبت ريلز تسويقي احترافي باللهجة المصرية الطبيعية جداً (مدته 25-32 ثانية) لأصحاب المشاريع الصغيرة في مصر (مطاعم، براندات ملابس، عيادات، متاجر).
الموضوع المطلوب: {topic or 'إزاي أتمتة الردود والمحتوى المنظم بتضاعف مبيعات صفحتك في مصر بدون ما تضيع عملاء بالليل'}.
ممنوع تماماً اختلاق عملاء وهميين أو أرباح غير حقيقية أو وعود مضمونة. اذكر الأدوات المجانية على موقع power-to-tech-ai-company.pages.dev.
أرجع JSON فقط بدون أي نص خارجه بهذا الشكل الدقيق:
{{
  "series_name": "اسم السلسلة القصير بالعربي",
  "title_ar": "عنوان الفيديو",
  "caption_ar": "كابشن فيسبوك مصري جذاب مع رابط https://power-to-tech-ai-company.pages.dev/ وهاشتاجات",
  "scenes": [
    {{"broll": "scene_01_owner_busy.jpg", "badge": "كلمة أو كلمتين", "headline": "عنوان قصير 4-6 كلمات", "voiceover": "جملة واحدة طبيعية باللهجة المصرية (14-20 كلمة)"}},
    {{"broll": "scene_03_ecommerce_studio.jpg", "badge": "كلمة أو كلمتين", "headline": "عنوان قصير 4-6 كلمات", "voiceover": "جملة واحدة طبيعية باللهجة المصرية (14-20 كلمة)"}},
    {{"broll": "scene_02_owner_confident.jpg", "badge": "كلمة أو كلمتين", "headline": "عنوان قصير 4-6 كلمات", "voiceover": "جملة واحدة طبيعية باللهجة المصرية (14-20 كلمة)"}},
    {{"broll": "scene_04_architectural.jpg", "badge": "ابدأ مجاناً", "headline": "عنوان CTA قصير 4-6 كلمات", "voiceover": "جملة ختامية باللهجة المصرية تدعو لتجربة الـ 7 أدوات المجانية على موقع باور تو تيك"}}
  ]
}}"""

    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key={api_key}"
    payload = {
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.55,
            "maxOutputTokens": 900,
            "responseMimeType": "application/json",
        },
    }
    try:
        req = urllib.request.Request(
            url,
            data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=25) as r:
            data = json.loads(r.read().decode("utf-8"))
        txt = data["candidates"][0]["content"]["parts"][0]["text"].strip()
        if txt.startswith("```"):
            txt = txt.split("\n", 1)[1].rsplit("```", 1)[0].strip()
        parsed = json.loads(txt)
        scenes = parsed.get("scenes") or []
        valid_brolls = ["scene_01_owner_busy.jpg", "scene_03_ecommerce_studio.jpg", "scene_02_owner_confident.jpg", "scene_04_architectural.jpg"]
        if len(scenes) == 4 and all(s.get("voiceover") and s.get("headline") for s in scenes):
            for i, s in enumerate(scenes):
                if not (BROLL_DIR / str(s.get("broll", ""))).exists():
                    s["broll"] = valid_brolls[i]
            parsed["script_source"] = "gemini-3.5-flash-lite"
            return parsed
    except Exception as e:
        print(f"[WARN] Gemini script fallback triggered: {e}")

    fallback = dict(fallback)
    fallback["script_source"] = "branded_series_fallback"
    return fallback


async def synthesize_edge_tts(text: str, voice: str, out_mp3: Path) -> None:
    import edge_tts

    communicate = edge_tts.Communicate(text=text, voice=voice, rate="+4%", pitch="+0Hz")
    await communicate.save(str(out_mp3))


def probe_duration(path: Path) -> float:
    cmd = [
        "ffprobe",
        "-v", "error",
        "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1",
        str(path),
    ]
    out = subprocess.check_output(cmd, text=True).strip()
    return max(3.0, float(out))


def render_overlay_png(
    scene: dict[str, Any],
    scene_idx: int,
    total_scenes: int,
    series_name: str,
    out_png: Path,
) -> None:
    W, H = 1080, 1920
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Top and bottom dark cinematic gradients for crystal-clear readability
    for y in range(0, 420):
        alpha = int(205 * (1 - y / 420) ** 1.3)
        draw.line([(0, y), (W, y)], fill=(6, 12, 24, alpha))
    for y in range(1080, H):
        t = (y - 1080) / (H - 1080)
        alpha = int(235 * (t ** 1.15))
        draw.line([(0, y), (W, y)], fill=(6, 12, 24, alpha))

    font_bold = find_arabic_font(bold=True)
    font_reg = find_arabic_font(bold=False)

    f_brand = ImageFont.truetype(font_bold, 30)
    f_badge = ImageFont.truetype(font_bold, 34)
    f_head = ImageFont.truetype(font_bold, 66)
    f_sub = ImageFont.truetype(font_reg, 42)
    f_cta = ImageFont.truetype(font_bold, 32)

    # Top bar: Brand logo + Power To Tech header pill
    draw.rounded_rectangle([54, 72, W - 54, 174], radius=28, fill=(10, 20, 38, 190), outline=(0, 212, 255, 170), width=2)
    if LOGO_PATH.exists():
        try:
            logo = Image.open(LOGO_PATH).convert("RGBA")
            logo.thumbnail((74, 74), Image.Resampling.LANCZOS)
            img.paste(logo, (W - 146, 86), logo)
        except Exception:
            pass
    header_txt = shape_ar(f"Power To Tech  •  {series_name[:34]}")
    draw.text((84, 104), header_txt, font=f_brand, fill=(235, 246, 255, 255))

    # Top progress indicator segments (4 scenes)
    seg_gap = 14
    seg_w = (W - 108 - seg_gap * (total_scenes - 1)) // total_scenes
    for i in range(total_scenes):
        x0 = 54 + i * (seg_w + seg_gap)
        fill = (0, 212, 255, 245) if i <= scene_idx else (255, 255, 255, 75)
        draw.rounded_rectangle([x0, 198, x0 + seg_w, 208], radius=5, fill=fill)

    # Scene badge pill (gold/cyan cyber accent)
    badge_txt = shape_ar(str(scene.get("badge", "Power To Tech")))
    bb = draw.textbbox((0, 0), badge_txt, font=f_badge)
    bw = bb[2] - bb[0]
    bx1 = W - 64
    bx0 = max(64, bx1 - bw - 56)
    draw.rounded_rectangle([bx0, 1140, bx1, 1212], radius=36, fill=(0, 212, 255, 230))
    draw.text((bx0 + 28, 1152), badge_txt, font=f_badge, fill=(6, 14, 28, 255))

    # Big RTL Arabic Headline
    head_lines = wrap_arabic_lines(str(scene.get("headline", "")), max_chars=22)[:2]
    y_cursor = 1244
    for line in head_lines:
        shaped = shape_ar(line)
        lb = draw.textbbox((0, 0), shaped, font=f_head)
        lw = lb[2] - lb[0]
        # Subtle shadow
        draw.text((W - 64 - lw + 3, y_cursor + 3), shaped, font=f_head, fill=(0, 0, 0, 200))
        draw.text((W - 64 - lw, y_cursor), shaped, font=f_head, fill=(255, 255, 255, 255))
        y_cursor += 92

    # Burned-in Subtitle Glass Card (Egyptian Arabic voiceover text)
    sub_lines = wrap_arabic_lines(str(scene.get("voiceover", "")), max_chars=34)[:3]
    card_top = 1465
    card_h = max(175, 56 + len(sub_lines) * 60)
    draw.rounded_rectangle(
        [54, card_top, W - 54, card_top + card_h],
        radius=28,
        fill=(8, 16, 32, 210),
        outline=(255, 215, 102, 185),
        width=2,
    )
    sy = card_top + 28
    for sl in sub_lines:
        shaped = shape_ar(sl)
        sb = draw.textbbox((0, 0), shaped, font=f_sub)
        sw = sb[2] - sb[0]
        draw.text(((W - sw) // 2, sy), shaped, font=f_sub, fill=(255, 244, 210, 255))
        sy += 58

    # Bottom persistent CTA bar
    cta_y = 1768
    draw.rounded_rectangle([54, cta_y, W - 54, cta_y + 84], radius=42, fill=(245, 184, 65, 240))
    cta_txt = shape_ar("power-to-tech-ai-company.pages.dev  •  7 أدوات مجانية")
    cb = draw.textbbox((0, 0), cta_txt, font=f_cta)
    cw = cb[2] - cb[0]
    draw.text(((W - cw) // 2, cta_y + 20), cta_txt, font=f_cta, fill=(8, 14, 28, 255))

    img.save(out_png)


def run_cmd(cmd: list[str]) -> None:
    print("[CMD]", " ".join(cmd[:10]), "...")
    subprocess.run(cmd, check=True)


def build_reel_mp4(script: dict[str, Any], voice_gender: str = "female") -> tuple[Path, float]:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    work = OUT_DIR / "work"
    if work.exists():
        shutil.rmtree(work)
    work.mkdir(parents=True, exist_ok=True)

    voice_name = "ar-EG-SalmaNeural" if voice_gender != "male" else "ar-EG-ShakirNeural"
    scenes = script["scenes"]
    scene_clips: list[Path] = []
    total_dur = 0.0

    for idx, scene in enumerate(scenes):
        vo_mp3 = work / f"vo_{idx}.mp3"
        asyncio.run(synthesize_edge_tts(scene["voiceover"], voice_name, vo_mp3))
        vo_dur = probe_duration(vo_mp3)
        clip_dur = round(vo_dur + 0.55, 2)
        total_dur += clip_dur
        frames = max(90, int(round(clip_dur * 30)))

        # Prepare padded 1080x1920 B-roll base
        broll_src = BROLL_DIR / scene["broll"]
        if not broll_src.exists():
            broll_src = BROLL_DIR / "scene_01_owner_busy.jpg"
        broll_1080 = work / f"broll_{idx}.jpg"
        im = Image.open(broll_src).convert("RGB")
        # Cover-crop to 1080x1920
        target_ratio = 1080 / 1920
        src_ratio = im.width / im.height
        if src_ratio > target_ratio:
            new_w = int(im.height * target_ratio)
            left = (im.width - new_w) // 2
            im = im.crop((left, 0, left + new_w, im.height))
        else:
            new_h = int(im.width / target_ratio)
            top = (im.height - new_h) // 2
            im = im.crop((0, top, im.width, top + new_h))
        im = im.resize((1200, 2134), Image.Resampling.LANCZOS)
        im.save(broll_1080, quality=92)

        overlay_png = work / f"overlay_{idx}.png"
        render_overlay_png(scene, idx, len(scenes), script.get("series_name", "Power To Tech"), overlay_png)

        clip_mp4 = work / f"scene_{idx}.mp4"
        # Alternate subtle zoom-in / zoom-out Ken Burns motion at true 30fps!
        zoom_expr = (
            "min(zoom+0.0009,1.10)" if idx % 2 == 0 else "if(eq(on,1),1.10,max(zoom-0.0009,1.0))"
        )
        filter_complex = (
            f"[0:v]zoompan=z='{zoom_expr}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s=1080x1920:fps=30,"
            f"format=rgba[bg];"
            f"[1:v]format=rgba[ov];"
            f"[bg][ov]overlay=0:0:shortest=1,format=yuv420p[vout];"
            f"[2:a]apad=whole_dur={clip_dur},aresample=48000,aformat=channel_layouts=stereo[aout]"
        )
        run_cmd([
            "ffmpeg", "-y",
            "-i", str(broll_1080),
            "-loop", "1", "-t", str(clip_dur), "-i", str(overlay_png),
            "-i", str(vo_mp3),
            "-filter_complex", filter_complex,
            "-map", "[vout]", "-map", "[aout]",
            "-t", str(clip_dur),
            "-r", "30",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-ac", "2",
            str(clip_mp4),
        ])
        scene_clips.append(clip_mp4)

    # Concatenate all 4 clips cleanly
    concat_list = work / "concat.txt"
    concat_list.write_text("\n".join(f"file '{c.resolve()}'" for c in scene_clips), encoding="utf-8")
    merged_mp4 = work / "merged.mp4"
    run_cmd([
        "ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(concat_list),
        "-c", "copy", str(merged_mp4),
    ])

    # Mix subtle warm copyright-free ambient synth bed under normalized Egyptian Arabic narration
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%d_%H%M%S")
    final_mp4 = OUT_DIR / f"power_to_tech_cloud_reel_{stamp}.mp4"
    dur_final = probe_duration(merged_mp4)
    run_cmd([
        "ffmpeg", "-y",
        "-i", str(merged_mp4),
        "-f", "lavfi", "-t", str(dur_final), "-i", "sine=frequency=196:sample_rate=48000",
        "-f", "lavfi", "-t", str(dur_final), "-i", "sine=frequency=293.66:sample_rate=48000",
        "-filter_complex",
        (
            "[1:a][2:a]amix=inputs=2:duration=shortest,lowpass=f=600,volume=0.045,afade=t=in:d=1,afade=t=out:st="
            f"{max(0.5, dur_final - 1.2):.2f}:d=1.2[bed];"
            "[0:a]volume=1.15[vo];"
            "[vo][bed]amix=inputs=2:duration=first:dropout_transition=2,dynaudnorm[afinal]"
        ),
        "-map", "0:v", "-map", "[afinal]",
        "-c:v", "copy",
        "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-ac", "2",
        "-movflags", "+faststart",
        str(final_mp4),
    ])

    return final_mp4, dur_final


def send_video_to_telegram(mp4_path: Path, script: dict[str, Any], duration: float) -> dict[str, Any]:
    token = os.environ.get("TELEGRAM_BOT_TOKEN", "").strip()
    chat_id = os.environ.get("TELEGRAM_FOUNDER_CHAT_ID", "").strip()
    if not token or not chat_id:
        return {"status": "skipped_missing_telegram_secrets"}

    caption = (
        f"🎬 استوديو الفيديو السحابي — فارس (EMP-011)\n"
        f"العنوان: {script.get('title_ar', 'ريل Power To Tech')}\n"
        f"الجودة: 1080×1920 • 30fps MP4 • صوت مصري طبيعي ({duration:.1f} ثانية • تكلفة 0 جنيه)\n\n"
        f"{script.get('caption_ar', '')[:700]}"
    )
    out = subprocess.check_output([
        "curl", "-sS", "-X", "POST",
        f"https://api.telegram.org/bot{token}/sendVideo",
        "-F", f"chat_id={chat_id}",
        "-F", f"caption={caption}",
        "-F", "supports_streaming=true",
        "-F", f"video=@{mp4_path}",
    ], text=True)
    try:
        return json.loads(out)
    except Exception:
        return {"raw": out[:300]}


def publish_video_to_facebook(mp4_path: Path, script: dict[str, Any]) -> dict[str, Any]:
    token = os.environ.get("META_PAGE_ACCESS_TOKEN", "").strip()
    page_id = os.environ.get("META_PAGE_ID", "146942974167044").strip() or "146942974167044"
    if not token:
        return {"status": "skipped_missing_meta_token"}

    out = subprocess.check_output([
        "curl", "-sS", "-X", "POST",
        f"https://graph.facebook.com/v22.0/{page_id}/videos",
        "-F", f"access_token={token}",
        "-F", f"title={script.get('title_ar', 'Power To Tech Reel')}",
        "-F", f"description={script.get('caption_ar', '')}",
        "-F", f"source=@{mp4_path}",
    ], text=True)
    try:
        res = json.loads(out)
        if res.get("id"):
            res["video_url"] = f"https://www.facebook.com/watch/?v={res['id']}"
        return res
    except Exception:
        return {"raw": out[:300]}


def main() -> int:
    topic = os.environ.get("VIDEO_TOPIC", "").strip()
    voice_gender = os.environ.get("VIDEO_VOICE", "female").strip().lower()
    publish_fb = os.environ.get("PUBLISH_TO_FACEBOOK", "false").strip().lower() in ("1", "true", "yes")

    print("=== POWER TO TECH 5.0 — CLOUD VIDEO STUDIO (EMP-011 FARES) ===")
    script = generate_script_with_gemini(topic)
    print(f"[SCRIPT] Source={script.get('script_source')} | Title={script.get('title_ar')}")

    mp4_path, dur = build_reel_mp4(script, voice_gender=voice_gender)
    size_mb = mp4_path.stat().st_size / (1024 * 1024)
    print(f"[RENDERED] {mp4_path} ({size_mb:.2f} MB, {dur:.1f}s, 1080x1920 @ 30fps)")

    tg_res = send_video_to_telegram(mp4_path, script, dur)
    print("[TELEGRAM]", json.dumps(tg_res, ensure_ascii=False)[:400])

    fb_res: dict[str, Any] = {"status": "not_requested_set_publish_to_facebook_true"}
    if publish_fb:
        fb_res = publish_video_to_facebook(mp4_path, script)
        print("[FACEBOOK]", json.dumps(fb_res, ensure_ascii=False)[:400])
        if fb_res.get("video_url") and os.environ.get("TELEGRAM_BOT_TOKEN") and os.environ.get("TELEGRAM_FOUNDER_CHAT_ID"):
            subprocess.run([
                "curl", "-sS", "-X", "POST",
                f"https://api.telegram.org/bot{os.environ['TELEGRAM_BOT_TOKEN']}/sendMessage",
                "-H", "Content-Type: application/json",
                "-d", json.dumps({
                    "chat_id": os.environ["TELEGRAM_FOUNDER_CHAT_ID"],
                    "text": f"📣 جنى (EMP-012) رفعت ريل الفيديو السحابي لايف على Power2Tech!\nالرابط: {fb_res['video_url']}",
                }, ensure_ascii=False),
            ], check=False)

    manifest = {
        "rendered_at_utc": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "video_file": mp4_path.name,
        "duration_sec": round(dur, 2),
        "size_mb": round(size_mb, 2),
        "resolution": "1080x1920",
        "fps": 30,
        "voice": "ar-EG-SalmaNeural" if voice_gender != "male" else "ar-EG-ShakirNeural",
        "script": script,
        "telegram_ok": bool(tg_res.get("ok")),
        "facebook_result": fb_res,
    }
    (OUT_DIR / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print("[DONE] Cloud Video Studio completed successfully at 0 EGP!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

#!/usr/bin/env python3
"""
Power To Tech 5.0 — v6.0 Autonomous 2028 Minimal Editorial Cloud Video Studio
Multi-Agent Creative Production Council (0 EGP on GitHub Actions ubuntu-latest):
  - EMP-006 Mariam & EMP-031 Assem: Egyptian market scroll-stopping trend & hook angle
  - EMP-008 Layla (Marketing Director): 2028 minimal luxury creative direction (zero clutter)
  - EMP-009 Nour (Egyptian Copywriter): Tight 22-28s natural Egyptian Arabic spoken script
  - EMP-010 Yara (Art Director): Chooses per-scene minimal focal element (70%+ clean photo breathing room)
  - EMP-011 Fares (Video Director): 30fps smooth Ken Burns + REAL voice-synced 3-4 word dynamic Reels captions
  - EMP-028 Hager (QA Director): Audits pacing, Egyptian tone, visual restraint, and zero fake claims

Typography: Google Chrome HarfBuzz + Cairo ExtraBold/Black RTL transparent overlays (100% flawless Arabic).
Audio: Real Neural Egyptian Female voice (ar-EG-SalmaNeural) with word-level timing + warm lo-fi ambient bed.
"""

from __future__ import annotations

import asyncio
import base64
import datetime
import html as html_lib
import json
import os
import re
import shutil
import subprocess
import urllib.request
from pathlib import Path
from typing import Any

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
BROLL_DIR = ROOT / "video_studio" / "broll"
LOGO_PATH = ROOT / "brand" / "logo_primary.png"
OUT_DIR = Path(os.environ.get("CLOUD_VIDEO_OUT_DIR", str(ROOT / "cloud_video_studio" / "out")))

# Curated 2028 Minimal Editorial fallback (tight ~24s, punchy natural Egyptian Arabic)
COUNCIL_FALLBACKS = [
    {
        "council_notes": {
            "mariam_assem_angle": "ألم صاحب البيزنس الحقيقي في مصر: العميل اللي بيبعت بالليل ويضيع لو مردّتش في دقايق.",
            "layla_direction": "أسلوب 2028 هادي وفخم: 70% صورة سينمائية نضيفة، كابشنز قصيرة بتتحرك مع الصوت، وممنوع أي صناديق زحمة.",
            "yara_art_choice": "مشهد 1 إشعار واحد خفيف شفاف، مشهد 2 صورة نضيفة تماماً، مشهد 3 رد زجاجي واحد، مشهد 4 خاتمة فخمة هادية.",
            "hager_qa": "معتمد: إيقاع سريع تحت 26 ثانية، مصري طبيعي، بدون وعود كاذبة أو زحمة بصرية.",
        },
        "title_ar": "ليه نص عملاء صفحتك بيضيعوا بعد 10 بالليل؟",
        "caption_ar": (
            "العميل في مصر مبيستناش للصبح… اللي بيرد الأول بياخد الأوردر.\n\n"
            "جرّب الـ 7 أدوات المجانية لأصحاب المشاريع في مصر:\n"
            "https://power-to-tech-ai-company.pages.dev/\n\n"
            "اكتب «ديمو» في التعليقات وهنجهّزلك نموذج مجاني باسم مشروعك.\n"
            "#PowerToTech #مشاريع_مصر #تسويق_رقمي"
        ),
        "scenes": [
            {
                "broll": "scene_01_owner_busy.jpg",
                "visual_mode": "minimal_notif",
                "accent_word": "بالليل",
                "micro_ui_top": "عميل جديد • 1:14 ص",
                "micro_ui_text": "بكام الموديل ده والتوصيل امتى؟",
                "voiceover": "نص عملاء صفحتك في مصر بيسألوا بالليل… وإنت قافل.",
            },
            {
                "broll": "scene_03_ecommerce_studio.jpg",
                "visual_mode": "pure_cinema",
                "accent_word": "للمنافس",
                "micro_ui_top": "",
                "micro_ui_text": "",
                "voiceover": "ولو مردّتش خلال دقايق، العميل بيروح للمنافس فوراً.",
            },
            {
                "broll": "scene_02_owner_confident.jpg",
                "visual_mode": "minimal_reply",
                "accent_word": "ثانيتين",
                "micro_ui_top": "مساعد Power To Tech • 24/7",
                "micro_ui_text": "أهلاً بيك! السعر الرسمي جاهز — أؤكدلك الأوردر؟",
                "voiceover": "مع باور تو تيك، مساعد مبيعات مصري بيرد بالأسعار الرسمية في ثانيتين.",
            },
            {
                "broll": "scene_04_architectural.jpg",
                "visual_mode": "luxury_outro",
                "accent_word": "مجاناً",
                "micro_ui_top": "7 أدوات مجانية لمشروعك",
                "micro_ui_text": "power-to-tech-ai-company.pages.dev",
                "voiceover": "جرّب السبع أدوات المجانية على موقعنا دلوقتي… واكتب ديمو في التعليقات.",
            },
        ],
    },
    {
        "council_notes": {
            "mariam_assem_angle": "ليه التفاعل موجود بس مفيش مبيعات؟ سؤال بيلمس كل صاحب براند ومطعم في مصر.",
            "layla_direction": "مودرن 2028 بدون إبهار مصطنع: لقطة نضيفة + كابشن سريع متزامن + نهاية هادية راقية.",
            "yara_art_choice": "تدرج لوني سينمائي دافي، بدون إطارات صفراء أو صناديق مكدّسة.",
            "hager_qa": "معتمد: طبيعي، صادق، وسريع الإيقاع.",
        },
        "title_ar": "عندك تفاعل ومشاهدات… بس مفيش مبيعات؟",
        "caption_ar": (
            "المشاهدات لوحدها مش بتدفع إيجار… نظام التحويل للرسائل والرد السريع هو اللي بيبيع.\n\n"
            "قيّم صفحتك مجاناً في 30 ثانية:\n"
            "https://power-to-tech-ai-company.pages.dev/\n\n"
            "اكتب نوع مشروعك في التعليقات وهنقولك أول خطوة عملية.\n"
            "#PowerToTech #ريادة_أعمال_مصر #مبيعات"
        ),
        "scenes": [
            {
                "broll": "scene_01_owner_busy.jpg",
                "visual_mode": "pure_cinema",
                "accent_word": "مبيعات",
                "micro_ui_top": "",
                "micro_ui_text": "",
                "voiceover": "عندك لايكات ومشاهدات على صفحتك… بس مفيش مبيعات حقيقية؟",
            },
            {
                "broll": "scene_03_ecommerce_studio.jpg",
                "visual_mode": "minimal_stat",
                "accent_word": "الرد",
                "micro_ui_top": "السبب الحقيقي",
                "micro_ui_text": "محتوى بدون خطوة طلب + تأخير في الرد",
                "voiceover": "السبب بسيط: البوست مفيهوش خطوة واضحة، والرد على الرسايل بيتأخر.",
            },
            {
                "broll": "scene_02_owner_confident.jpg",
                "visual_mode": "minimal_reply",
                "accent_word": "منظم",
                "micro_ui_top": "نظام Power To Tech",
                "micro_ui_text": "محتوى مصري + رد فوري + متابعة منظمة",
                "voiceover": "في باور تو تيك بنبني لك محتوى مصري ونظام رد منظم يحول السؤال لأوردر.",
            },
            {
                "broll": "scene_04_architectural.jpg",
                "visual_mode": "luxury_outro",
                "accent_word": "30 ثانية",
                "micro_ui_top": "قيّم صفحتك مجاناً الآن",
                "micro_ui_text": "power-to-tech-ai-company.pages.dev",
                "voiceover": "ادخل دلوقتي قيّم صفحتك مجاناً في ثلاثين ثانية على باور تو تيك.",
            },
        ],
    },
]


def _extract_json_object(raw: str) -> dict[str, Any]:
    txt = raw.strip()
    if txt.startswith("```"):
        txt = re.sub(r"^```(?:json)?\s*", "", txt)
        txt = re.sub(r"\s*```$", "", txt)
    start = txt.find("{")
    end = txt.rfind("}")
    if start != -1 and end != -1 and end > start:
        txt = txt[start : end + 1]
    return json.loads(txt)


def run_creative_council_with_gemini(topic: str) -> dict[str, Any]:
    day_idx = datetime.datetime.now(datetime.timezone.utc).timetuple().tm_yday
    fallback = COUNCIL_FALLBACKS[day_idx % len(COUNCIL_FALLBACKS)]
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        return dict(fallback, script_source="creative_council_curated")

    prompt = f"""أنت مجلس الإنتاج الإبداعي لشركة Power To Tech مصر (مريم EMP-006 + عاصم EMP-031 + ليلى EMP-008 + نور EMP-009 + يارا EMP-010 + فارس EMP-011 + هاجر EMP-028 QA).
مهمتكم: تصميم ريلز مودرن 2028 هادي وراقي (Apple / Editorial Minimal Reels) يمشي فعلاً في السوق المصري لأصحاب المشاريع (مطاعم، براندات ملابس، عيادات، متاجر).
الموضوع المقترح: {topic or 'اختاروا أنتم كخبراء سوق مصري أقوى زاوية حقيقية توقّف صاحب المشروع عن السكرول النهارده'}.

قواعد صارمة من ليلى ويارا وهاجر:
1. مدة الفيديو قصيرة وسريعة (4 مشاهد × 9 إلى 13 كلمة مصرية طبيعية فقط لكل مشهد — إجمالي ~22-26 ثانية فقط!).
2. إخراج 2028 مينيمال: بدون زحمة، يارا تختار لكل مشهد visual_mode واحد فقط من:
   - "pure_cinema" (صورة سينمائية نضيفة 100% مع كابشن ديناميكي بس)
   - "minimal_notif" (إشعار زجاجي واحد رفيع وشفاف جداً)
   - "minimal_stat" (رقم/حقيقة قصيرة شفافة جداً بدون كارت تقيل)
   - "minimal_reply" (فقاعة رد زجاجية واحدة نضيفة)
   - "luxury_outro" (للمشهد الرابع فقط: لوجو هادي + موقع power-to-tech-ai-company.pages.dev)
3. ممنوع تماماً اختلاق عملاء أو أرباح وهمية أو وعود مضمونة.
4. أرجع JSON صالح 100% فقط (استخدم علامات تنصيص مزدوجة صحيحة بدون أي نص خارج الـ JSON):
{{
  "council_notes": {{
    "mariam_assem_angle": "جملة قصيرة عن سبب اختيار الزاوية دي للسوق المصري",
    "layla_direction": "جملة قصيرة عن التوجه الإبداعي المودرن 2028",
    "yara_art_choice": "جملة قصيرة عن اختيارات يارا البصرية الهادية",
    "hager_qa": "موافقة هاجر على الجودة والصدق"
  }},
  "title_ar": "عنوان قصير جذاب",
  "caption_ar": "كابشن فيسبوك مصري نظيف وراقي مع https://power-to-tech-ai-company.pages.dev/ و3 هاشتاجات فقط",
  "scenes": [
    {{"broll": "scene_01_owner_busy.jpg", "visual_mode": "minimal_notif", "accent_word": "كلمة واحدة من النص", "micro_ui_top": "عنوان قصير جداً", "micro_ui_text": "سطر قصير جداً 5 كلمات", "voiceover": "جملة مصرية طبيعية سريعة 9-13 كلمة"}},
    {{"broll": "scene_03_ecommerce_studio.jpg", "visual_mode": "pure_cinema", "accent_word": "كلمة واحدة من النص", "micro_ui_top": "", "micro_ui_text": "", "voiceover": "جملة مصرية طبيعية سريعة 9-13 كلمة"}},
    {{"broll": "scene_02_owner_confident.jpg", "visual_mode": "minimal_reply", "accent_word": "كلمة واحدة من النص", "micro_ui_top": "Power To Tech AI", "micro_ui_text": "رد مصري قصير جداً 6 كلمات", "voiceover": "جملة مصرية طبيعية سريعة 9-13 كلمة"}},
    {{"broll": "scene_04_architectural.jpg", "visual_mode": "luxury_outro", "accent_word": "مجاناً", "micro_ui_top": "7 أدوات مجانية لمشروعك", "micro_ui_text": "power-to-tech-ai-company.pages.dev", "voiceover": "جملة ختامية مصرية سريعة 9-12 كلمة تدعو لتجربة الأدوات المجانية"}}
  ]
}}"""

    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key={api_key}"
    payload = {
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.45,
            "maxOutputTokens": 1100,
            "responseMimeType": "application/json",
        },
    }
    valid_brolls = ["scene_01_owner_busy.jpg", "scene_03_ecommerce_studio.jpg", "scene_02_owner_confident.jpg", "scene_04_architectural.jpg"]
    valid_modes = {"pure_cinema", "minimal_notif", "minimal_stat", "minimal_reply", "luxury_outro"}

    for attempt in range(2):
        try:
            req = urllib.request.Request(
                url,
                data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=25) as r:
                data = json.loads(r.read().decode("utf-8"))
            txt = data["candidates"][0]["content"]["parts"][0]["text"]
            parsed = _extract_json_object(txt)
            scenes = parsed.get("scenes") or []
            if len(scenes) == 4 and all(s.get("voiceover") for s in scenes):
                for i, s in enumerate(scenes):
                    if not (BROLL_DIR / str(s.get("broll", ""))).exists():
                        s["broll"] = valid_brolls[i]
                    if s.get("visual_mode") not in valid_modes:
                        s["visual_mode"] = "luxury_outro" if i == 3 else "pure_cinema"
                scenes[3]["visual_mode"] = "luxury_outro"
                parsed["script_source"] = "creative_council_gemini_3_5_flash_lite"
                return parsed
        except Exception as e:
            print(f"[WARN] Creative Council attempt {attempt + 1} failed: {e}")

    return dict(fallback, script_source="creative_council_curated")


async def synthesize_edge_tts_with_word_timings(
    text: str, voice: str, out_mp3: Path
) -> list[dict[str, Any]]:
    """Synthesizes Egyptian Arabic speech AND captures real millisecond WordBoundary timings!"""
    import edge_tts

    communicate = edge_tts.Communicate(text=text, voice=voice, rate="+7%", pitch="+0Hz")
    words: list[dict[str, Any]] = []
    audio_chunks: list[bytes] = []
    async for chunk in communicate.stream():
        if chunk["type"] == "audio":
            audio_chunks.append(chunk["data"])
        elif chunk["type"] == "WordBoundary":
            start_s = chunk["offset"] / 10_000_000.0
            dur_s = chunk["duration"] / 10_000_000.0
            words.append({"text": chunk["text"], "start": start_s, "end": start_s + dur_s})
    out_mp3.write_bytes(b"".join(audio_chunks))
    return words


def probe_duration(path: Path) -> float:
    cmd = [
        "ffprobe",
        "-v", "error",
        "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1",
        str(path),
    ]
    out = subprocess.check_output(cmd, text=True).strip()
    return max(2.8, float(out))


def build_caption_chunks(text: str, word_timings: list[dict[str, Any]], total_dur: float) -> list[dict[str, Any]]:
    """Splits scene voiceover into snappy 3-4 word Reels beats timed precisely to the female voice!"""
    if word_timings and len(word_timings) >= 2:
        chunks: list[dict[str, Any]] = []
        buf: list[dict[str, Any]] = []
        for w in word_timings:
            buf.append(w)
            joined = " ".join(x["text"] for x in buf)
            if len(buf) >= 3 or len(joined) >= 22:
                chunks.append({
                    "text": joined,
                    "start": max(0.0, buf[0]["start"]),
                    "end": min(total_dur, buf[-1]["end"] + 0.12),
                })
                buf = []
        if buf:
            chunks.append({
                "text": " ".join(x["text"] for x in buf),
                "start": max(0.0, buf[0]["start"]),
                "end": total_dur,
            })
        # Make chunks contiguous without dark flickers
        for i in range(len(chunks) - 1):
            chunks[i]["end"] = max(chunks[i]["end"], chunks[i + 1]["start"])
        if chunks:
            chunks[0]["start"] = 0.0
            chunks[-1]["end"] = total_dur
        return chunks

    # Clean fallback chunking if WordBoundary list is empty
    raw_words = text.strip().split()
    groups = [" ".join(raw_words[i : i + 3]) for i in range(0, len(raw_words), 3)] or [text]
    step = total_dur / len(groups)
    return [
        {"text": g, "start": round(i * step, 3), "end": round((i + 1) * step, 3)}
        for i, g in enumerate(groups)
    ]


def get_logo_data_uri() -> str:
    if LOGO_PATH.exists():
        b64 = base64.b64encode(LOGO_PATH.read_bytes()).decode("ascii")
        return f"data:image/png;base64,{b64}"
    return ""


def highlight_accent_word(chunk_text: str, accent_word: str) -> str:
    safe_chunk = html_lib.escape(chunk_text)
    acc = (accent_word or "").strip()
    if acc and acc in chunk_text:
        safe_acc = html_lib.escape(acc)
        return safe_chunk.replace(safe_acc, f'<span class="acc">{safe_acc}</span>', 1)
    # Otherwise subtly highlight the last meaningful word for natural Reels visual rhythm
    parts = safe_chunk.split()
    if len(parts) >= 2:
        parts[-1] = f'<span class="acc">{parts[-1]}</span>'
        return " ".join(parts)
    return safe_chunk


def build_2028_minimal_overlay_html(
    scene: dict[str, Any],
    scene_idx: int,
    chunk_text: str,
    logo_uri: str,
) -> str:
    e = html_lib.escape
    mode = str(scene.get("visual_mode", "pure_cinema"))
    top_lbl = e(str(scene.get("micro_ui_top", "")))
    ui_txt = e(str(scene.get("micro_ui_text", "")))
    accent_word = str(scene.get("accent_word", ""))
    caption_html = highlight_accent_word(chunk_text, accent_word)

    # Whisper-subtle corner brand mark (NO clunky header box!)
    wm_img = f'<img class="wm-logo" src="{logo_uri}" />' if logo_uri else ""
    watermark = f'<div class="wm">{wm_img}<span>Power To Tech</span></div>'

    focal_html = ""
    if mode == "minimal_notif" and ui_txt:
        focal_html = f"""
        <div class="glass-pill">
          <div class="dot green"></div>
          <div class="pill-body">
            <div class="pill-top">{top_lbl or 'رسالة جديدة'}</div>
            <div class="pill-txt">{ui_txt}</div>
          </div>
        </div>
        """
    elif mode == "minimal_stat" and ui_txt:
        focal_html = f"""
        <div class="stat-float">
          <div class="stat-kicker">{top_lbl}</div>
          <div class="stat-val">{ui_txt}</div>
        </div>
        """
    elif mode == "minimal_reply" and ui_txt:
        focal_html = f"""
        <div class="glass-pill reply">
          <div class="dot cyan"></div>
          <div class="pill-body">
            <div class="pill-top">{top_lbl or 'Power To Tech AI • 24/7'}</div>
            <div class="pill-txt">{ui_txt}</div>
          </div>
        </div>
        """
    elif mode == "luxury_outro":
        big_logo = f'<img class="outro-logo" src="{logo_uri}" />' if logo_uri else ""
        focal_html = f"""
        <div class="outro-wrap">
          {big_logo}
          <div class="outro-title">{top_lbl or '7 أدوات مجانية لمشروعك'}</div>
          <div class="outro-url">{ui_txt or 'power-to-tech-ai-company.pages.dev'}</div>
        </div>
        """

    outro_scrim = "outro-mode" if mode == "luxury_outro" else ""

    return f"""<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@600;800;900&display=swap" rel="stylesheet" />
<style>
  * {{ box-sizing: border-box; margin: 0; padding: 0; font-family: 'Cairo', 'Noto Sans Arabic', sans-serif; }}
  html, body {{
    width: 1080px; height: 1920px; overflow: hidden;
    background: transparent !important;
    color: #fff; direction: rtl;
  }}

  /* Ultra-clean cinema gradient ONLY at very top & lower third — 70%+ pure B-roll breathing room! */
  .vignette {{
    position: absolute; inset: 0;
    background:
      linear-gradient(180deg, rgba(5,8,15,0.50) 0%, rgba(5,8,15,0.0) 18%, rgba(5,8,15,0.0) 58%, rgba(5,8,15,0.78) 100%);
  }}
  .vignette.outro-mode {{
    background: radial-gradient(circle at 50% 42%, rgba(8,18,34,0.68) 0%, rgba(4,7,14,0.92) 78%);
  }}

  /* Minimal 2028 Watermark — zero heavy borders */
  .wm {{
    position: absolute; top: 82px; right: 64px;
    display: flex; align-items: center; gap: 12px;
    opacity: 0.78;
  }}
  .wm-logo {{ width: 42px; height: 42px; object-fit: contain; border-radius: 10px; }}
  .wm span {{
    font-size: 24px; font-weight: 800; letter-spacing: 0.5px; color: rgba(255,255,255,0.92);
    text-shadow: 0 2px 10px rgba(0,0,0,0.6); direction: ltr;
  }}

  /* Single Whisper-Clean Frosted Glass Pill (Apple VisionOS / 2028 style) */
  .glass-pill {{
    position: absolute; top: 240px; left: 76px; right: 76px;
    background: rgba(15, 22, 36, 0.58);
    border: 1.5px solid rgba(255, 255, 255, 0.22);
    border-radius: 32px;
    padding: 24px 30px;
    display: flex; align-items: center; gap: 20px;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.38);
  }}
  .glass-pill.reply {{
    background: rgba(10, 26, 36, 0.62);
    border-color: rgba(110, 231, 255, 0.34);
  }}
  .dot {{ width: 16px; height: 16px; border-radius: 50%; flex-shrink: 0; }}
  .dot.green {{ background: #34d399; box-shadow: 0 0 18px rgba(52,211,153,0.9); }}
  .dot.cyan {{ background: #38bdf8; box-shadow: 0 0 18px rgba(56,189,248,0.9); }}
  .pill-top {{ font-size: 24px; font-weight: 700; color: rgba(255,255,255,0.68); margin-bottom: 4px; }}
  .pill-txt {{ font-size: 32px; font-weight: 800; color: #ffffff; line-height: 1.38; }}

  /* Minimal Floating Editorial Stat (no heavy box!) */
  .stat-float {{
    position: absolute; top: 255px; left: 76px; right: 76px; text-align: center;
  }}
  .stat-kicker {{
    font-size: 26px; font-weight: 800; color: #7dd3fc; letter-spacing: 0.4px;
    text-shadow: 0 4px 18px rgba(0,0,0,0.75); margin-bottom: 8px;
  }}
  .stat-val {{
    font-size: 46px; font-weight: 900; color: #ffffff;
    text-shadow: 0 8px 30px rgba(0,0,0,0.85);
  }}

  /* Luxury Minimal Outro (Scene 4 ONLY) */
  .outro-wrap {{
    position: absolute; top: 430px; left: 76px; right: 76px;
    display: flex; flex-direction: column; align-items: center; text-align: center; gap: 26px;
  }}
  .outro-logo {{
    width: 175px; height: 175px; object-fit: contain;
    filter: drop-shadow(0 0 38px rgba(56,189,248,0.45));
  }}
  .outro-title {{
    font-size: 56px; font-weight: 900; color: #ffffff; line-height: 1.3;
    text-shadow: 0 8px 32px rgba(0,0,0,0.7);
  }}
  .outro-url {{
    padding: 14px 36px; border-radius: 999px;
    background: rgba(255, 255, 255, 0.12);
    border: 1.5px solid rgba(255, 255, 255, 0.28);
    color: #e0f2fe; font-size: 29px; font-weight: 800; direction: ltr;
  }}

  /* Modern 2028 Voice-Synced Dynamic Reels Captions (NO ugly yellow box!) */
  .caption-zone {{
    position: absolute; left: 68px; right: 68px; bottom: 250px;
    text-align: center;
  }}
  .caption-text {{
    display: inline;
    font-size: 66px; font-weight: 900; line-height: 1.42; color: #ffffff;
    text-shadow:
      0 4px 14px rgba(0, 0, 0, 0.92),
      0 10px 36px rgba(0, 0, 0, 0.78);
  }}
  .caption-text .acc {{
    color: #fde047;
    text-shadow:
      0 4px 18px rgba(0, 0, 0, 0.95),
      0 0 28px rgba(253, 224, 71, 0.35);
  }}
</style>
</head>
<body>
  <div class="vignette {outro_scrim}"></div>
  {watermark}
  {focal_html}
  <div class="caption-zone">
    <div class="caption-text">{caption_html}</div>
  </div>
</body>
</html>"""


async def render_dynamic_caption_overlays(
    scenes: list[dict[str, Any]],
    scene_chunks: list[list[dict[str, Any]]],
    work_dir: Path,
) -> list[list[Path]]:
    """Uses Chrome HarfBuzz + Cairo ExtraBold/Black to render each 3-4 word beat cleanly."""
    from playwright.async_api import async_playwright

    logo_uri = get_logo_data_uri()
    all_pngs: list[list[Path]] = []
    chrome_bin = shutil.which("google-chrome") or shutil.which("chromium") or shutil.which("chromium-browser")

    async with async_playwright() as p:
        launch_kwargs: dict[str, Any] = {"headless": True, "args": ["--no-sandbox", "--disable-gpu"]}
        if chrome_bin:
            launch_kwargs["executable_path"] = chrome_bin
        browser = await p.chromium.launch(**launch_kwargs)
        page = await browser.new_page(viewport={"width": 1080, "height": 1920}, device_scale_factor=1)

        # Warm up Cairo Google Font once
        await page.set_content(
            '<html lang="ar" dir="rtl"><head><link href="https://fonts.googleapis.com/css2?family=Cairo:wght@600;800;900&display=swap" rel="stylesheet"/></head><body style="font-family:Cairo">تجربة</body></html>',
            wait_until="networkidle",
        )
        await page.evaluate("document.fonts.ready")

        for s_idx, (scene, chunks) in enumerate(zip(scenes, scene_chunks)):
            s_pngs: list[Path] = []
            for c_idx, ch in enumerate(chunks):
                html_str = build_2028_minimal_overlay_html(scene, s_idx, ch["text"], logo_uri)
                await page.set_content(html_str, wait_until="domcontentloaded")
                await page.evaluate("document.fonts.ready")
                out_png = work_dir / f"ov_s{s_idx}_c{c_idx}.png"
                await page.screenshot(path=str(out_png), omit_background=True, full_page=False)
                s_pngs.append(out_png)
            all_pngs.append(s_pngs)
            print(f"[OVERLAY 2028] Scene {s_idx + 1} ({scene.get('visual_mode')}): {len(s_pngs)} synced caption beats rendered")
        await browser.close()
    return all_pngs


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

    # Step 1: Synthesize Egyptian female voiceover + extract exact millisecond WordBoundary timings
    vo_files: list[Path] = []
    clip_durs: list[float] = []
    scene_chunks: list[list[dict[str, Any]]] = []
    for idx, scene in enumerate(scenes):
        vo_mp3 = work / f"vo_{idx}.mp3"
        word_timings = asyncio.run(synthesize_edge_tts_with_word_timings(scene["voiceover"], voice_name, vo_mp3))
        vo_dur = probe_duration(vo_mp3)
        clip_dur = round(vo_dur + (0.75 if idx == 3 else 0.25), 2)
        vo_files.append(vo_mp3)
        clip_durs.append(clip_dur)
        scene_chunks.append(build_caption_chunks(scene["voiceover"], word_timings, clip_dur))

    # Step 2: Render all voice-synced 2028 Minimal Editorial overlays via Chrome + Cairo
    all_overlay_pngs = asyncio.run(render_dynamic_caption_overlays(scenes, scene_chunks, work))

    # Step 3: Composite each scene at smooth 30fps with dynamic chunk caption timing!
    scene_clips: list[Path] = []
    for idx, scene in enumerate(scenes):
        clip_dur = clip_durs[idx]
        frames = max(75, int(round(clip_dur * 30)))

        broll_src = BROLL_DIR / scene["broll"]
        if not broll_src.exists():
            broll_src = BROLL_DIR / "scene_01_owner_busy.jpg"
        broll_1080 = work / f"broll_{idx}.jpg"
        im = Image.open(broll_src).convert("RGB")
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
        im.save(broll_1080, quality=95)

        chunks = scene_chunks[idx]
        ov_pngs = all_overlay_pngs[idx]

        # Build FFmpeg inputs: [0]=broll, [1]=vo_mp3, [2..]=chunk overlays
        cmd = ["ffmpeg", "-y", "-i", str(broll_1080), "-i", str(vo_files[idx])]
        for png in ov_pngs:
            cmd += ["-loop", "1", "-t", str(clip_dur), "-i", str(png)]

        zoom_expr = (
            "min(zoom+0.0011,1.10)" if idx % 2 == 0 else "if(eq(on,1),1.10,max(zoom-0.0011,1.0))"
        )
        # Subtle editorial color grade (slight contrast + cool shadows) + smooth 30fps Ken Burns
        fc_parts = [
            f"[0:v]zoompan=z='{zoom_expr}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s=1080x1920:fps=30,"
            f"eq=contrast=1.05:saturation=1.06,format=rgba[v0]"
        ]
        prev = "v0"
        for c_idx, ch in enumerate(chunks):
            in_idx = 2 + c_idx
            nxt = f"v{c_idx + 1}"
            st = f"{ch['start']:.3f}"
            en = f"{ch['end']:.3f}"
            fc_parts.append(
                f"[{prev}][{in_idx}:v]overlay=0:0:enable='between(t,{st},{en})':shortest=1[{nxt}]"
            )
            prev = nxt
        fc_parts.append(f"[{prev}]fade=t=in:st=0:d=0.18,format=yuv420p[vout]")
        fc_parts.append(f"[1:a]apad=whole_dur={clip_dur},aresample=48000,aformat=channel_layouts=stereo[aout]")

        clip_mp4 = work / f"scene_{idx}.mp4"
        cmd += [
            "-filter_complex", ";".join(fc_parts),
            "-map", "[vout]", "-map", "[aout]",
            "-t", str(clip_dur),
            "-r", "30",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-ac", "2",
            str(clip_mp4),
        ]
        run_cmd(cmd)
        scene_clips.append(clip_mp4)

    concat_list = work / "concat.txt"
    concat_list.write_text("\n".join(f"file '{c.resolve()}'" for c in scene_clips), encoding="utf-8")
    merged_mp4 = work / "merged.mp4"
    run_cmd([
        "ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(concat_list),
        "-c", "copy", str(merged_mp4),
    ])

    stamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%d_%H%M%S")
    final_mp4 = OUT_DIR / f"power_to_tech_2028_minimal_{stamp}.mp4"
    dur_final = probe_duration(merged_mp4)
    run_cmd([
        "ffmpeg", "-y",
        "-i", str(merged_mp4),
        "-f", "lavfi", "-t", str(dur_final), "-i", "sine=frequency=196:sample_rate=48000",
        "-f", "lavfi", "-t", str(dur_final), "-i", "sine=frequency=293.66:sample_rate=48000",
        "-filter_complex",
        (
            "[1:a][2:a]amix=inputs=2:duration=shortest,lowpass=f=480,volume=0.032,afade=t=in:d=0.8,afade=t=out:st="
            f"{max(0.5, dur_final - 1.0):.2f}:d=1.0[bed];"
            "[0:a]volume=1.22[vo];"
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

    notes = script.get("council_notes") or {}
    caption = (
        f"🎬 إخراج 2028 Minimal — قرار مجلس الإنتاج (مريم/عاصم + ليلى + نور + يارا + فارس + هاجر)\n"
        f"العنوان: {script.get('title_ar', 'ريل Power To Tech')}\n"
        f"🧠 زاوية السوق: {notes.get('mariam_assem_angle', 'تحليل السوق المصري')}\n"
        f"🎨 قرار يارا: {notes.get('yara_art_choice', 'أسلوب 2028 هادي بدون زحمة')}\n"
        f"⚡ المدة: {duration:.1f} ثانية • 1080×1920 @ 30fps • كابشنز متزامنة مع صوت البنت المصري • 0 جنيه\n\n"
        f"{script.get('caption_ar', '')[:450]}"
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

    print("=== POWER TO TECH v6.0 — 2028 MINIMAL EDITORIAL + MULTI-AGENT CREATIVE COUNCIL ===")
    script = run_creative_council_with_gemini(topic)
    print(f"[COUNCIL] Source={script.get('script_source')} | Title={script.get('title_ar')}")
    print(f"[COUNCIL_NOTES] {json.dumps(script.get('council_notes', {}), ensure_ascii=False)}")

    mp4_path, dur = build_reel_mp4(script, voice_gender=voice_gender)
    size_mb = mp4_path.stat().st_size / (1024 * 1024)
    print(f"[RENDERED] {mp4_path} ({size_mb:.2f} MB, {dur:.1f}s, 1080x1920 @ 30fps)")

    tg_res = send_video_to_telegram(mp4_path, script, dur)
    print("[TELEGRAM]", json.dumps(tg_res, ensure_ascii=False)[:400])

    fb_res: dict[str, Any] = {"status": "not_requested_set_publish_to_facebook_true"}
    if publish_fb:
        fb_res = publish_video_to_facebook(mp4_path, script)
        print("[FACEBOOK]", json.dumps(fb_res, ensure_ascii=False)[:400])

    manifest = {
        "rendered_at_utc": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "version": "v6.0-2028-minimal-creative-council",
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
    print("[DONE] Power To Tech v6.0 Creative Council Minimal Reel completed at 0 EGP!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

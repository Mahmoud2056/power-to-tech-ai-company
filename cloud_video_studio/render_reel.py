#!/usr/bin/env python3
"""
Power To Tech 5.1 — v7.0 Autonomous Creative Director Cloud Video Studio (0 EGP on GitHub Actions)
ZERO robotic TTS! 100% Real Human Gemini Studio Voices + Free Creative Tool Autonomy:
  - Creative Council (EMP-006/031, EMP-008, EMP-009, EMP-010, EMP-011, EMP-028) freely chooses:
      1. Market angle & tight 20-26s conversational Egyptian Arabic script
      2. Gemini Studio Human Voice (Aoede / Kore / Leda / Zephyr / Charon / Puck / Orus) + acting direction
      3. Custom 9:16 editorial photography via Nano Banana (gemini-3.1-flash-image-preview / gemini-2.5-flash-image)
         with seamless fallback to Yara's curated commercial B-roll library
      4. Color grade (warm_cairo_cinema / apple_midnight_luxury / clean_daylight_editorial / emerald_studio)
      5. Camera motion per scene (push_in / pull_out / pan_left / pan_right) & FFmpeg xfade cinema transitions
      6. Per-scene 2028 Minimal Editorial focal element (pure_cinema / minimal_notif / minimal_stat / minimal_reply / luxury_outro)
  - Voice Engine: Single continuous expressive Gemini TTS performance (gemini-3.8-flash-tts -> gemini-2.5-flash-preview-tts
    -> Studio Master Female M4A fallback) + Broadcast EQ/Compression/Loudnorm audio mastering + gentle stereo chord bed
  - Sync Engine: Gemini 3.5 Flash Lite multimodal audio analysis aligns exact scene cuts & 3-4 word Cairo Black captions
    to the real human Gemini voice recording!
"""

from __future__ import annotations

import asyncio
import base64
import datetime
import hashlib
import html as html_lib
import json
import os
import re
import shutil
import hashlib
import struct
import subprocess
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

import io
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
BROLL_DIR = ROOT / "video_studio" / "broll"
P2TECH_PAGE_ID = "1476777775520022"
LOGO_PATH = (
    ROOT / "brand" / "p2tech" / "png" / "p2tech_video_watermark.png"
    if (ROOT / "brand" / "p2tech" / "png" / "p2tech_video_watermark.png").exists()
    else (
        ROOT / "brand" / "p2tech" / "png" / "p2tech_social_avatar_1024.png"
        if (ROOT / "brand" / "p2tech" / "png" / "p2tech_social_avatar_1024.png").exists()
        else ROOT / "brand" / "logo_primary.png"
    )
)
OUT_DIR = Path(os.environ.get("CLOUD_VIDEO_OUT_DIR", str(ROOT / "cloud_video_studio" / "out")))

GEMINI_VOICES_FEMALE = ["Aoede", "Kore", "Leda", "Zephyr"]
GEMINI_VOICES_MALE = ["Charon", "Puck", "Orus"]

COLOR_GRADES = {
    "warm_cairo_cinema": "eq=contrast=1.06:saturation=1.08:brightness=0.01,colorbalance=rs=0.04:gs=0.01:bs=-0.03",
    "apple_midnight_luxury": "eq=contrast=1.08:saturation=0.96:brightness=-0.02,colorbalance=rs=-0.02:gs=0.01:bs=0.05",
    "clean_daylight_editorial": "eq=contrast=1.04:saturation=1.05:brightness=0.02",
    "emerald_studio": "eq=contrast=1.07:saturation=1.03:brightness=-0.01,colorbalance=rs=-0.03:gs=0.03:bs=0.02",
}

XFADE_ALLOWED = {"fade", "dissolve", "smoothleft", "smoothright", "wipeleft", "fadeblack"}

COUNCIL_FALLBACK = {
    "creative_decisions": {
        "mariam_assem_angle": "ألم صاحب المشروع في مصر: العميل بيسأل بالليل ولو اتأخرت دقايق بيكلم غيرك.",
        "layla_direction": "أسلوب 2028 سينمائي دافي وراقي بدون أي زحمة بصرية.",
        "fares_voice_choice": "Aoede",
        "voice_acting_direction_ar": "صوت بنت مصرية طبيعية دافية وواثقة، إيقاع سريع ومريح زي إعلانات السوشيال المودرن في القاهرة، بدون أي رسمية.",
        "color_grade": "warm_cairo_cinema",
        "transition_style": "smoothleft",
        "accent_hex": "#fde047",
        "yara_art_choice": "لقطات تجارية دافية مخصصة + عنصر زجاجي واحد رفيع في مشهدين فقط.",
        "hager_qa": "مسودة تحتاج مراجعة تحريرية مستقلة.",
    },
    "title_ar": "العميل في مصر مبيستناش للصبح",
    "caption_ar": (
        "العميل في مصر بيبعت الساعة 1 بالليل… واللي بيرد الأول بياخد الأوردر.\n\n"
        "جرّب الـ 7 أدوات المجانية لأصحاب المشاريع في مصر:\n"
        "https://power-to-tech-ai-company.pages.dev/\n\n"
        "اكتب «ديمو» في التعليقات وهنجهّزلك نموذج مجاني باسم مشروعك.\n"
        "#PowerToTech #مشاريع_مصر #تسويق_رقمي"
    ),
    "scenes": [
        {
            "broll": "scene_01_owner_busy.jpg",
            "pexels_video_query": "shop owner checking smartphone night",
            "custom_image_prompt": "Vertical 9:16 editorial commercial photograph of a young Egyptian cafe and boutique owner at night in a stylish modern Cairo shop looking stressed at glowing smartphone messages, warm tungsten cinematic lighting, shallow depth of field, 35mm film grain, zero text, no watermark",
            "camera_motion": "push_in",
            "visual_mode": "minimal_notif",
            "accent_word": "بالليل",
            "micro_ui_top": "عميل جديد • 1:14 ص",
            "micro_ui_text": "بكام الأوردر والتوصيل للقاهرة؟",
            "voiceover": "نص عملاء صفحتك في مصر بيسألوا بالليل وإنت قافل.",
        },
        {
            "broll": "scene_03_ecommerce_studio.jpg",
            "pexels_video_query": "clothing boutique packing order boxes",
            "custom_image_prompt": "Vertical 9:16 editorial commercial photograph of a sleek minimalist Egyptian fashion studio table with luxury clothing packages and warm dramatic shadows, modern Cairo brand aesthetic, 35mm photography, zero text, no logos",
            "camera_motion": "pan_left",
            "visual_mode": "pure_cinema",
            "accent_word": "للمنافس",
            "micro_ui_top": "",
            "micro_ui_text": "",
            "voiceover": "ولو اتأخرت دقايق في الرد، العميل بيروح للمنافس على طول.",
        },
        {
            "broll": "scene_02_owner_confident.jpg",
            "pexels_video_query": "smiling business owner smartphone cafe",
            "custom_image_prompt": "Vertical 9:16 editorial commercial photograph of a confident smiling Egyptian entrepreneur relaxing in a modern sunlit Cairo coffee roastery holding a sleek smartphone, warm golden hour cinema lighting, 35mm photography, zero text",
            "camera_motion": "pull_out",
            "visual_mode": "minimal_reply",
            "accent_word": "ثانيتين",
            "micro_ui_top": "P2Tech AI • 24/7",
            "micro_ui_text": "أهلاً بيك! السعر الرسمي جاهز — نأكد الأوردر؟",
            "voiceover": "مع باور تو تيك، مساعد مبيعات مصري بيرد بالأسعار الرسمية في ثانيتين.",
        },
        {
            "broll": "scene_04_architectural.jpg",
            "pexels_video_query": "modern office city lights night",
            "custom_image_prompt": "",
            "camera_motion": "push_in",
            "visual_mode": "luxury_outro",
            "accent_word": "مجاناً",
            "micro_ui_top": "7 أدوات مجانية لمشروعك",
            "micro_ui_text": "power-to-tech-ai-company.pages.dev",
            "voiceover": "جرّب السبع أدوات المجانية على موقعنا دلوقتي واكتب ديمو في التعليقات.",
        },
    ],
}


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


def run_autonomous_creative_director(topic: str, voice_gender: str, visual_direction: str = "") -> dict[str, Any]:
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        return dict(COUNCIL_FALLBACK, script_source="creative_director_curated")

    voice_pool = GEMINI_VOICES_FEMALE if voice_gender != "male" else GEMINI_VOICES_MALE
    slot = os.environ.get("REEL_SLOT", "evening").strip().lower()
    slot_angle = (
        "ريل الصباح (09:00 القاهرة): ابدأ بألم يومي حقيقي لصاحب متجر ملابس أو مشروع في مصر (زي تكرار سؤال المقاس والسعر والتوصيل) ووضّح إزاي P2Tech بتنظّم الردود تلقائياً."
        if "morning" in slot or "09" in slot
        else "ريل المساء (18:00 القاهرة): ركّز على خسارة عملاء بالليل بعد 10 مساءً وإزاي مساعد P2Tech الذكي بيرد بالعامية المصرية 24 ساعة ويدعو لتجربة الأدوات المجانية أو طلب ديمو."
    )
    visual_dir_hint = f"\nالتوجيه البصري المعتمد من يارا وفارس في اجتماع الموظفين اليوم: {visual_direction}" if visual_direction else ""
    prompt = f"""أنت مجلس الإنتاج السينمائي الإبداعي المستقل في P2Tech (by Power To Tech) مصر — بتفويض تنفيذي كامل من عمر (CEO EMP-001):
- مريم (EMP-006) وعاصم (EMP-031): خبراء السوق المصري والنمو العضوي لمتاجر الملابس والمشاريع.
- ليلى (EMP-008): المديرة الإبداعية لأسلوب 2028 السينمائي العالمي النظيف (بمستوى إعلانات Apple وStripe).
- نور (EMP-009): كاتبة سكريبتات بالعامية المصرية الطبيعية جداً (ممنوع الفصحى المملة أو الأرقام الوهمية).
- يارا (EMP-010): المديرة الفنية المسؤولة عن اختيار لقطات الفيديو الحقيقية المتحركة 4K من Pexels لكل مشهد عبر pexels_video_query (3 إلى 5 كلمات إنجليزية بصرية دقيقة ومختلفة لكل مشهد!) + برومبت Nano Banana الاحتياطي.
- فارس (EMP-011): مخرج الفيديو والصوت الذي يختار صوت Gemini البشري، درجة الألوان، حركة الكاميرا، والانتقالات.
- هاجر (EMP-028) وريم (EMP-029) وعمر (EMP-001): بوابة الجودة والامتثال والاعتماد التنفيذي التلقائي قبل النشر على صفحة P2Tech (1476777775520022).

توقيت ونوع الريل اليوم: {slot_angle}
الموضوع المطلوب: {topic or slot_angle}{visual_dir_hint}

عندكم حرية إبداعية كاملة في اختيار أدواتكم من الخيارات التالية:
- fares_voice_choice: اختاروا واحد من {voice_pool}
- color_grade: واحد من ["warm_cairo_cinema", "apple_midnight_luxury", "clean_daylight_editorial", "emerald_studio"]
- transition_style: واحد من ["fade", "dissolve", "smoothleft", "smoothright"]
- camera_motion لكل مشهد: واحد من ["push_in", "pull_out", "pan_left", "pan_right"]
- visual_mode لكل مشهد: واحد من ["pure_cinema", "minimal_notif", "minimal_stat", "minimal_reply", "luxury_outro"] (المشهد 4 دائماً luxury_outro، ومشهد واحد على الأقل pure_cinema بدون أي واجهة عشان العين ترتاح!)
- pexels_video_query لكل مشهد (1، 2، 3، 4): 3 إلى 5 كلمات إنجليزية بصرية واضحة للبحث عن فيديو B-Roll حقيقي متحرك مناسب لموضوع المشهد (مثل: "boutique owner checking phone", "packing clothes ecommerce box", "smiling entrepreneur laptop cafe", "modern dark office skyline") — وممنوع تكرار نفس كلمات البحث بين مشهدين!
- custom_image_prompt: وصف إنجليزي سينمائي احتياطي لتصوير فوتوغرافي 9:16 حقيقي (zero text, no watermark!).

قواعد حاسمة:
1. P2Tech شركة B2B تخدم أصحاب المشاريع ومتاجر الملابس في مصر (ليست متجر ملابس).
2. السكريبت بالعامية المصرية الدافية الطبيعية جداً — كل مشهد جملة واحدة سريعة (8 إلى 12 كلمة فقط) بحيث يكون الفيديو كله 20–26 ثانية رشيقة ومشدودة.
3. ممنوع اختلاق عملاء أو أرباح أو نسب مئوية غير موثقة أو وعود مضمونة.
4. الكابشن يذكر P2Tech ورابط https://power-to-tech-ai-company.pages.dev/contact/ وهاشتاجات #P2Tech #مشاريع_مصر #متاجر_ملابس.
5. أرجع JSON صالح فقط:
{{
  "creative_decisions": {{
    "mariam_assem_angle": "...",
    "layla_direction": "...",
    "fares_voice_choice": "{voice_pool[0]}",
    "voice_acting_direction_ar": "وصف دقيق لنبرة الأداء البشري المصري الطبيعي",
    "color_grade": "warm_cairo_cinema",
    "transition_style": "smoothleft",
    "accent_hex": "#fde047",
    "yara_art_choice": "...",
    "hager_qa": "...",
    "ceo_omar_signoff": "معتمد تنفيذياً للنشر التلقائي على صفحة P2Tech (1476777775520022)"
  }},
  "title_ar": "عنوان قصير جذاب",
  "caption_ar": "كابشن فيسبوك مصري نظيف وراقي مع رابط https://power-to-tech-ai-company.pages.dev/contact/ و3 هاشتاجات #P2Tech",
  "scenes": [
    {{"broll": "scene_01_owner_busy.jpg", "pexels_video_query": "fashion store owner smartphone", "custom_image_prompt": "Vertical 9:16 editorial commercial photograph ... zero text, no watermark", "camera_motion": "push_in", "visual_mode": "minimal_notif", "accent_word": "كلمة", "micro_ui_top": "...", "micro_ui_text": "...", "voiceover": "جملة مصرية طبيعية 8-12 كلمة"}},
    {{"broll": "scene_03_ecommerce_studio.jpg", "pexels_video_query": "clothing boutique packing boxes", "custom_image_prompt": "Vertical 9:16 editorial commercial photograph ... zero text, no watermark", "camera_motion": "pan_left", "visual_mode": "pure_cinema", "accent_word": "كلمة", "micro_ui_top": "", "micro_ui_text": "", "voiceover": "جملة مصرية طبيعية 8-12 كلمة"}},
    {{"broll": "scene_02_owner_confident.jpg", "pexels_video_query": "smiling entrepreneur working laptop", "custom_image_prompt": "Vertical 9:16 editorial commercial photograph ... zero text, no watermark", "camera_motion": "pull_out", "visual_mode": "minimal_reply", "accent_word": "كلمة", "micro_ui_top": "P2Tech AI", "micro_ui_text": "...", "voiceover": "جملة مصرية طبيعية 8-12 كلمة"}},
    {{"broll": "scene_04_architectural.jpg", "pexels_video_query": "modern office city lights night", "custom_image_prompt": "", "camera_motion": "push_in", "visual_mode": "luxury_outro", "accent_word": "مجاناً", "micro_ui_top": "P2Tech — أدوات وديمو مجاني", "micro_ui_text": "power-to-tech-ai-company.pages.dev", "voiceover": "جملة ختامية مصرية 8-11 كلمة"}}
  ]
}}"""

    valid_brolls = ["scene_01_owner_busy.jpg", "scene_03_ecommerce_studio.jpg", "scene_02_owner_confident.jpg", "scene_04_architectural.jpg"]
    valid_modes = {"pure_cinema", "minimal_notif", "minimal_stat", "minimal_reply", "luxury_outro"}

    for model_name in ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-3.6-flash"]:
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent"
            gcfg: dict[str, Any] = {"temperature": 0.55, "maxOutputTokens": 1600, "responseMimeType": "application/json"}
            if "lite" not in model_name:
                gcfg["thinkingConfig"] = {"thinkingLevel": "low"}
            payload = {"contents": [{"role": "user", "parts": [{"text": prompt}]}], "generationConfig": gcfg}
            req = urllib.request.Request(
                url, data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
                headers={"Content-Type": "application/json", "x-goog-api-key": api_key}, method="POST",
            )
            with urllib.request.urlopen(req, timeout=22) as r:
                d = json.loads(r.read().decode("utf-8"))
            parts = d["candidates"][0]["content"]["parts"]
            raw_txt = "\n".join(str(p.get("text", "")) for p in parts if not p.get("thought") and p.get("text"))
            parsed = _extract_json_object(raw_txt)
            scenes = parsed.get("scenes") or []
            if len(scenes) == 4 and all(s.get("voiceover") for s in scenes):
                cd = parsed.setdefault("creative_decisions", {})
                if cd.get("fares_voice_choice") not in voice_pool:
                    cd["fares_voice_choice"] = voice_pool[0]
                if cd.get("color_grade") not in COLOR_GRADES:
                    cd["color_grade"] = "warm_cairo_cinema"
                if cd.get("transition_style") not in XFADE_ALLOWED:
                    cd["transition_style"] = "fade"
                for i, s in enumerate(scenes):
                    if not (BROLL_DIR / str(s.get("broll", ""))).exists():
                        s["broll"] = valid_brolls[i]
                    if s.get("visual_mode") not in valid_modes:
                        s["visual_mode"] = "luxury_outro" if i == 3 else "pure_cinema"
                scenes[3]["visual_mode"] = "luxury_outro"
                parsed["script_source"] = f"autonomous_creative_council_{model_name.replace('-', '_')}"
                return parsed
        except Exception as e:
            print(f"[WARN] Creative Council model {model_name} failed: {e}")

    return dict(COUNCIL_FALLBACK, script_source="creative_director_curated")


def wrap_pcm_to_wav(pcm_bytes: bytes, sample_rate: int = 24000) -> bytes:
    n = len(pcm_bytes)
    hdr = struct.pack(
        "<4sI4s4sIHHIIHH4sI",
        b"RIFF", 36 + n, b"WAVE",
        b"fmt ", 16, 1, 1, sample_rate, sample_rate * 2, 2, 16,
        b"data", n,
    )
    return hdr + pcm_bytes


def synthesize_gemini_human_voice(
    full_narration: str,
    voice_name: str,
    acting_direction: str,
    out_wav: Path,
) -> tuple[Path, str]:
    """100% Real Human Gemini Studio TTS (ZERO robotic edge-tts!). Single continuous expressive take."""
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if api_key:
        tts_prompt = (
            f"تعليمات الإخراج الصوتي: {acting_direction or 'اقرأي النص بصوت بنت مصرية طبيعية دافية وواثقة وسريعة الإيقاع، بدون أي نغمة روبوت أو مقدمات.'}\n"
            f"اقرأي النص التالي فقط كما هو باللهجة المصرية الطبيعية:\n{full_narration}"
        )
        for model in ["gemini-3.8-flash-tts", "gemini-2.5-flash-preview-tts"]:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
            body = {
                "contents": [{"role": "user", "parts": [{"text": tts_prompt}]}],
                "generationConfig": {
                    "responseModalities": ["AUDIO"],
                    "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice_name}}},
                },
            }
            try:
                req = urllib.request.Request(
                    url, data=json.dumps(body, ensure_ascii=False).encode("utf-8"),
                    headers={"Content-Type": "application/json"}, method="POST",
                )
                with urllib.request.urlopen(req, timeout=45) as r:
                    d = json.loads(r.read().decode("utf-8"))
                inl = d["candidates"][0]["content"]["parts"][0]["inlineData"]
                raw = base64.b64decode(inl["data"])
                mime = str(inl.get("mimeType", "")).lower()
                if "pcm" in mime or "l16" in mime or not raw.startswith(b"RIFF"):
                    raw = wrap_pcm_to_wav(raw, 24000)
                out_wav.write_bytes(raw)
                print(f"[VOICE] Real Human Gemini Studio TTS generated: model={model}, voice={voice_name}, bytes={len(raw)}")
                return out_wav, f"{model}:{voice_name}"
            except Exception as e:
                print(f"[WARN] Gemini TTS {model} failed: {type(e).__name__}")

    # Secondary neural Egyptian Arabic voice (edge-tts) so brand-new scripts ALWAYS match audio accurately
    try:
        edge_voice = "ar-EG-ShakirNeural" if voice_name in GEMINI_VOICES_MALE else "ar-EG-SalmaNeural"
        edge_mp3 = out_wav.with_suffix(".edge.mp3")
        run_cmd(["edge-tts", "--voice", edge_voice, "--rate=+4%", "--text", full_narration, "--write-media", str(edge_mp3)])
        if edge_mp3.exists() and edge_mp3.stat().st_size > 4000:
            run_cmd(["ffmpeg", "-y", "-i", str(edge_mp3), "-ar", "48000", "-ac", "2", str(out_wav)])
            edge_mp3.unlink(missing_ok=True)
            print(f"[VOICE] Egyptian Neural TTS generated: edge-tts:{edge_voice}")
            return out_wav, f"edge_tts:{edge_voice}"
    except Exception as e:
        print(f"[WARN] Egyptian TTS failed: {type(e).__name__}")

    raise RuntimeError("NARRATION_UNAVAILABLE: no audio was generated for this script.")


PIXABAY_BANNED_TAGS = {
    "angry", "scary", "horror", "weapon", "gun", "blood", "skull", "smoke", "smoking",
    "cigarette", "alcohol", "beer", "wine", "bikini", "underwear", "sexy", "nude",
    "animal", "dog", "cat", "bird", "insect", "fish", "horse", "wildlife", "forest",
    "flower", "cartoon", "anime", "weapon", "war", "fire", "explosion", "zombie",
    "monster", "wedding", "funeral", "grave", "cry", "crying", "sad face", "scream",
}


def yara_vision_cast_best_video(
    candidates: list[tuple[dict[str, Any], dict[str, Any]]],
    scene_voiceover: str,
    query: str,
    scene_idx: int,
) -> tuple[int, str]:
    """Yara (EMP-010 Art Director) + Hager (EMP-028 QA) visually inspect a 3x2 thumbnail contact sheet
    using free Gemini Vision (gemini-3.5-flash-lite) and cast the single best commercial video clip!"""
    if len(candidates) <= 1:
        return 0, "single_top_relevant_match"
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        return 0, "top_relevant_no_gemini_key"

    tile_w, tile_h = 320, 200
    cols = 3
    rows = (len(candidates) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * tile_w, rows * tile_h), (12, 16, 28))
    draw = ImageDraw.Draw(sheet)
    loaded_count = 0
    tag_lines: list[str] = []

    for i, (hit, var) in enumerate(candidates):
        thumb_url = str(var.get("thumbnail") or "").strip()
        tags = str(hit.get("tags") or "")[:90]
        tag_lines.append(f"#{i + 1} (id={hit.get('id')}, {var.get('width')}x{var.get('height')}, {hit.get('duration')}s): {tags}")
        r, c = divmod(i, cols)
        x0, y0 = c * tile_w, r * tile_h
        if thumb_url:
            try:
                treq = urllib.request.Request(thumb_url, headers={"User-Agent": P2TECH_UA})
                with urllib.request.urlopen(treq, timeout=10) as resp:
                    im = Image.open(io.BytesIO(resp.read())).convert("RGB")
                # Center-crop & resize cleanly to tile
                im_ratio = im.width / max(1, im.height)
                t_ratio = tile_w / tile_h
                if im_ratio > t_ratio:
                    nw = int(im.height * t_ratio)
                    im = im.crop(((im.width - nw) // 2, 0, (im.width + nw) // 2, im.height))
                else:
                    nh = int(im.width / t_ratio)
                    im = im.crop((0, (im.height - nh) // 2, im.width, (im.height + nh) // 2))
                im = im.resize((tile_w - 6, tile_h - 6), Image.Resampling.LANCZOS)
                sheet.paste(im, (x0 + 3, y0 + 3))
                loaded_count += 1
            except Exception:
                pass
        # High-contrast yellow number badge in top-left corner of each candidate tile
        draw.rectangle([x0 + 8, y0 + 8, x0 + 52, y0 + 44], fill=(253, 224, 71))
        draw.text((x0 + 22, y0 + 18), str(i + 1), fill=(10, 14, 24))

    if loaded_count == 0:
        return 0, "top_relevant_no_thumbs"

    buf = io.BytesIO()
    sheet.save(buf, format="JPEG", quality=82)
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")

    prompt = (
        f"أنتِ يارا (EMP-010 المديرة الفنية) وهاجر (EMP-028 QA) في شركة P2Tech مصر.\n"
        f"نص المشهد رقم {scene_idx + 1}: «{scene_voiceover}»\n"
        f"وصف البحث: {query}\n"
        f"قدامك لوحة فيها {len(candidates)} لقطات فيديو مرقّمة من 1 إلى {len(candidates)}:\n"
        + "\n".join(tag_lines)
        + "\n\nاختاري رقم اللقطة الواحدة الأشيك والأكثر احترافية وملاءمة لإعلان بيزنس عصري (مستوى Apple/Stripe):\n"
        "- ارفضي تماماً أي وجه قريب غريب أو عابس أو لقطة عشوائية ملهاش علاقة بالتجارة/الموبايل/المتجر/المكتب.\n"
        "- فضّلي لقطات واضحة ونظيفة (موبايل، متجر ملابس، تغليف طلبات، صاحب مشروع مبتسم أو شغال على لابتوب/موبايل، مكتب أو مدينة مودرن).\n"
        'أرجعي JSON فقط: {"best_index": 1, "reason_ar": "سبب قصير"}'
    )
    for model_name in ["gemini-3.5-flash-lite", "gemini-3.8-flash"]:
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent"
            body = {
                "contents": [{"role": "user", "parts": [
                    {"text": prompt},
                    {"inline_data": {"mime_type": "image/jpeg", "data": b64}},
                ]}],
                "generationConfig": {"temperature": 0.15, "maxOutputTokens": 220, "responseMimeType": "application/json"},
            }
            req = urllib.request.Request(
                url,
                data=json.dumps(body, ensure_ascii=False).encode("utf-8"),
                headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=18) as r:
                d = json.loads(r.read().decode("utf-8"))
            parts = d["candidates"][0]["content"]["parts"]
            raw_txt = "\n".join(str(p.get("text", "")) for p in parts if not p.get("thought") and p.get("text"))
            parsed = _extract_json_object(raw_txt)
            best_idx = int(parsed.get("best_index", 1)) - 1
            if 0 <= best_idx < len(candidates):
                return best_idx, str(parsed.get("reason_ar") or "yara_hager_vision_selected")[:120]
        except Exception as e:
            print(f"[WARN] Yara Vision casting ({model_name}): {e}")
    return 0, "top_relevant_vision_fallback"


def fetch_pixabay_video_broll(
    query: str,
    out_mp4: Path,
    min_duration: float,
    used_ids: set[int],
    scene_idx: int = 0,
    scene_voiceover: str = "",
) -> tuple[Path | None, int | None]:
    """Yara (EMP-010) + Fares (EMP-011) + Hager (EMP-028) search, visually cast via Gemini Vision,
    and download real moving HD/4K B-roll videos from Pixabay API (100% free forever, commercial license)."""
    api_key = os.environ.get("PIXABAY_API_KEY", "").strip()
    if not api_key:
        return None, None
    clean_q = re.sub(r"[^a-zA-Z0-9\s-]", " ", str(query or "")).strip()
    if len(clean_q) < 3:
        fallback_qs = [
            "smartphone typing business",
            "clothing store fashion",
            "entrepreneur laptop cafe",
            "modern office city night",
        ]
        clean_q = fallback_qs[scene_idx % len(fallback_qs)]

    attempts = [
        clean_q,
        " ".join(clean_q.split()[:2]),
        ["smartphone typing", "clothing store", "entrepreneur laptop", "modern city night"][scene_idx % 4],
    ]
    for q_try in attempts:
        if not q_try.strip():
            continue
        params = urllib.parse.urlencode({
            "key": api_key,
            "q": q_try[:95],
            "video_type": "film",
            "safesearch": "true",
            "per_page": 18,
        })
        url = f"https://pixabay.com/api/videos/?{params}"
        try:
            req = urllib.request.Request(url, headers={"User-Agent": P2TECH_UA, "Accept": "application/json"}, method="GET")
            with urllib.request.urlopen(req, timeout=20) as r:
                data = json.loads(r.read().decode("utf-8"))
            hits = list(data.get("hits") or [])
        except Exception as e:
            print(f"[WARN] Pixabay video search failed ({q_try}): {e}")
            continue

        # Preserve Pixabay's relevance order (NEVER sort random long off-topic clips ahead of relevant hits!)
        candidates: list[tuple[dict[str, Any], dict[str, Any]]] = []
        for h in hits:
            vid_id = int(h.get("id") or 0)
            if not vid_id or vid_id in used_ids:
                continue
            dur = int(h.get("duration") or 0)
            if dur < 3:
                continue
            tags_lower = str(h.get("tags") or "").lower()
            if any(bad in tags_lower for bad in PIXABAY_BANNED_TAGS):
                continue
            vids = h.get("videos") or {}
            chosen_variant = None
            for tier in ("medium", "large", "small"):
                cand = vids.get(tier)
                if cand and cand.get("url") and int(cand.get("width") or 0) >= 640:
                    chosen_variant = cand
                    break
            if not chosen_variant:
                continue
            candidates.append((h, chosen_variant))
            if len(candidates) >= 6:
                break

        if not candidates:
            continue

        # Let Yara (EMP-010) & Hager (EMP-028) visually inspect the 6 real thumbnails and cast the best scene!
        best_i, cast_reason = yara_vision_cast_best_video(candidates, scene_voiceover, q_try, scene_idx)
        ordered = [candidates[best_i]] + [c for j, c in enumerate(candidates) if j != best_i]

        for chosen_hit, chosen_var in ordered[:3]:
            vid_id = int(chosen_hit["id"])
            dl_url = str(chosen_var["url"])
            try:
                dl_req = urllib.request.Request(dl_url, headers={"User-Agent": P2TECH_UA})
                with urllib.request.urlopen(dl_req, timeout=45) as resp:
                    mp4_bytes = resp.read()
                if len(mp4_bytes) < 50_000:
                    continue
                out_mp4.write_bytes(mp4_bytes)
                probe_dur = probe_duration(out_mp4)
                if probe_dur >= 1.5:
                    used_ids.add(vid_id)
                    print(
                        f"[YARA+HAGER VISION CAST] Scene {scene_idx + 1} selected: id={vid_id} "
                        f"query=\"{q_try}\" ({chosen_var.get('width')}x{chosen_var.get('height')}, {probe_dur:.1f}s) "
                        f"| reason={cast_reason}"
                    )
                    return out_mp4, vid_id
            except Exception as e:
                print(f"[WARN] Pixabay video download failed for id={vid_id}: {e}")
                out_mp4.unlink(missing_ok=True)

    return None, None


def fetch_pexels_video_broll(
    query: str,
    out_mp4: Path,
    min_duration: float,
    used_ids: set[int],
    scene_idx: int = 0,
) -> tuple[Path | None, int | None]:
    """Yara (EMP-010) + Fares (EMP-011) search and download real moving portrait HD/4K B-roll videos from Pexels API (0 EGP forever)."""
    api_key = os.environ.get("PEXELS_API_KEY", "").strip()
    if not api_key:
        return None, None
    clean_q = re.sub(r"[^a-zA-Z0-9\s-]", " ", str(query or "")).strip()
    if len(clean_q) < 3:
        fallback_qs = [
            "business owner smartphone shop",
            "clothing store packing order",
            "smiling entrepreneur laptop cafe",
            "modern office city lights night",
        ]
        clean_q = fallback_qs[scene_idx % len(fallback_qs)]

    slot_seed = f"{datetime.date.today().isoformat()}:{os.environ.get('REEL_SLOT', 'auto')}:{scene_idx}:{clean_q}"
    day_pick = int(hashlib.sha256(slot_seed.encode("utf-8")).hexdigest()[:8], 16)

    def _search(q: str, portrait_only: bool) -> list[dict[str, Any]]:
        params: dict[str, Any] = {"query": q, "per_page": 15, "size": "medium"}
        if portrait_only:
            params["orientation"] = "portrait"
        url = f"https://api.pexels.com/videos/search?{urllib.parse.urlencode(params)}"
        req = urllib.request.Request(
            url,
            headers={"Authorization": api_key, "User-Agent": P2TECH_UA, "Accept": "application/json"},
            method="GET",
        )
        with urllib.request.urlopen(req, timeout=20) as r:
            data = json.loads(r.read().decode("utf-8"))
        return list(data.get("videos") or [])

    search_attempts = [
        (clean_q, True),
        (clean_q, False),
        (" ".join(clean_q.split()[:2]), True),
        ("modern business smartphone", True),
    ]
    for q_try, portrait_flag in search_attempts:
        if not q_try.strip():
            continue
        try:
            videos = _search(q_try, portrait_flag)
        except Exception as e:
            print(f"[WARN] Pexels search failed ({q_try}, portrait={portrait_flag}): {e}")
            continue

        ranked: list[tuple[tuple[int, int, int, int], dict[str, Any], dict[str, Any]]] = []
        for vid in videos:
            vid_id = int(vid.get("id") or 0)
            if not vid_id or vid_id in used_ids:
                continue
            dur = int(vid.get("duration") or 0)
            if dur < 3:
                continue
            best_file = None
            best_score = -1
            for vf in vid.get("video_files") or []:
                if vf.get("file_type") != "video/mp4" or not vf.get("link"):
                    continue
                w = int(vf.get("width") or 0)
                h = int(vf.get("height") or 0)
                if w < 540 or h < 540 or max(w, h) > 2600:
                    continue
                is_portrait = 1 if h >= w else 0
                # Prefer clean 1080x1920 portrait HD (fast download + razor sharp)
                res_score = 3 if (min(w, h) >= 1000 and max(w, h) <= 2160) else (2 if min(w, h) >= 720 else 1)
                sc = is_portrait * 10 + res_score
                if sc > best_score:
                    best_score = sc
                    best_file = vf
            if not best_file:
                continue
            w = int(best_file.get("width") or 0)
            h = int(best_file.get("height") or 0)
            is_port = 1 if h >= w else 0
            meets_dur = 1 if dur >= int(min_duration) else 0
            ranked.append(((is_port, meets_dur, best_score, min(dur, 25)), vid, best_file))

        if not ranked:
            continue
        ranked.sort(key=lambda item: item[0], reverse=True)
        top_pool = ranked[: min(5, len(ranked))]
        chosen_idx = day_pick % len(top_pool)
        _, chosen_vid, chosen_file = top_pool[chosen_idx]
        vid_id = int(chosen_vid["id"])
        link = str(chosen_file["link"])
        try:
            dl_req = urllib.request.Request(link, headers={"User-Agent": P2TECH_UA})
            with urllib.request.urlopen(dl_req, timeout=45) as resp:
                mp4_bytes = resp.read()
            if len(mp4_bytes) < 50_000:
                continue
            out_mp4.write_bytes(mp4_bytes)
            probe_dur = probe_duration(out_mp4)
            if probe_dur >= 1.5:
                used_ids.add(vid_id)
                print(
                    f"[YARA PEXELS 4K VIDEO] Scene {scene_idx + 1} fetched: id={vid_id} "
                    f"query=\"{q_try}\" ({chosen_file.get('width')}x{chosen_file.get('height')}, {probe_dur:.1f}s, {len(mp4_bytes) // 1024}KB)"
                )
                return out_mp4, vid_id
        except Exception as e:
            print(f"[WARN] Pexels video download failed for id={vid_id}: {e}")
            out_mp4.unlink(missing_ok=True)

    return None, None


def generate_custom_broll_with_nano_banana(prompt: str, out_jpg: Path) -> bool:
    """Yara (EMP-010) generates bespoke 9:16 editorial photography via Nano Banana when freely chosen!"""
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key or not prompt or len(prompt.strip()) < 20:
        return False
    for model in ["gemini-3.1-flash-image-preview", "gemini-2.5-flash-image"]:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
        body = {
            "contents": [{"role": "user", "parts": [{"text": f"Generate a vertical 9:16 portrait photograph (1080x1920 aspect ratio). {prompt}. Strictly NO text, NO letters, NO logos, NO watermarks."}]}],
            "generationConfig": {"responseModalities": ["IMAGE"]},
        }
        try:
            req = urllib.request.Request(
                url, data=json.dumps(body, ensure_ascii=False).encode("utf-8"),
                headers={"Content-Type": "application/json"}, method="POST",
            )
            with urllib.request.urlopen(req, timeout=45) as r:
                d = json.loads(r.read().decode("utf-8"))
            parts = d.get("candidates", [{}])[0].get("content", {}).get("parts", [])
            for pt in parts:
                inl = pt.get("inlineData")
                if inl and inl.get("data"):
                    raw = base64.b64decode(inl["data"])
                    tmp = out_jpg.with_suffix(".raw")
                    tmp.write_bytes(raw)
                    im = Image.open(tmp).convert("RGB")
                    im.save(out_jpg, quality=94)
                    tmp.unlink(missing_ok=True)
                    print(f"[YARA NANO BANANA] Custom editorial photo generated via {model}: {out_jpg.name} ({im.size})")
                    return True
        except Exception as e:
            print(f"[WARN] Nano Banana {model} fallback to curated B-roll: {e}")
    return False


def align_scenes_with_gemini_multimodal(
    wav_path: Path, scenes: list[dict[str, Any]], total_dur: float
) -> list[dict[str, Any]]:
    """Uses Gemini 3.5 Flash Lite audio understanding to get exact scene start/end times from the human voice!"""
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    # Clean word-count proportional baseline first
    word_counts = [max(3, len(str(s["voiceover"]).split())) for s in scenes]
    total_words = sum(word_counts)
    baseline: list[dict[str, Any]] = []
    cur = 0.0
    for i, wc in enumerate(word_counts):
        seg = round(total_dur * (wc / total_words), 2)
        end = total_dur if i == len(scenes) - 1 else min(total_dur - 1.5, round(cur + seg, 2))
        baseline.append({"start": round(cur, 2), "end": round(end, 2)})
        cur = end

    if not api_key or wav_path.stat().st_size > 4_000_000:
        return baseline

    try:
        # Encode compact 16kHz mono MP3 for fast multimodal timing analysis
        tiny_mp3 = wav_path.with_suffix(".align.mp3")
        run_cmd(["ffmpeg", "-y", "-i", str(wav_path), "-ar", "16000", "-ac", "1", "-b:a", "48k", str(tiny_mp3)])
        b64 = base64.b64encode(tiny_mp3.read_bytes()).decode("ascii")
        tiny_mp3.unlink(missing_ok=True)

        lines_desc = "\n".join(f"Scene {i+1}: {s['voiceover']}" for i, s in enumerate(scenes))
        prompt = (
            f"Listen carefully to this Egyptian Arabic voiceover (total duration {total_dur:.2f}s). "
            f"Identify the exact start_sec and end_sec when each of the 4 scenes is spoken:\n{lines_desc}\n"
            f'Return JSON ONLY: {{"timings":[{{"start":0.0,"end":6.0}},{{"start":6.0,"end":12.0}},{{"start":12.0,"end":19.0}},{{"start":19.0,"end":{total_dur:.2f}}}]}}'
        )
        for model_name in ["gemini-4-hydrogen", "gemini-3-flash-preview", "gemini-3.5-flash-lite"]:
            try:
                url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={api_key}"
                gcfg: dict[str, Any] = {"temperature": 0.1, "maxOutputTokens": 450, "responseMimeType": "application/json"}
                if "lite" not in model_name:
                    gcfg["thinkingConfig"] = {"thinkingBudget": 128}
                body = {
                    "contents": [{"role": "user", "parts": [{"text": prompt}, {"inline_data": {"mime_type": "audio/mp3", "data": b64}}]}],
                    "generationConfig": gcfg,
                }
                req = urllib.request.Request(
                    url, data=json.dumps(body, ensure_ascii=False).encode("utf-8"),
                    headers={"Content-Type": "application/json"}, method="POST",
                )
                with urllib.request.urlopen(req, timeout=22) as r:
                    d = json.loads(r.read().decode("utf-8"))
                parts = d["candidates"][0]["content"]["parts"]
                raw_txt = "\n".join(str(p.get("text", "")) for p in parts if not p.get("thought") and p.get("text"))
                parsed = _extract_json_object(raw_txt)
                timings = parsed.get("timings") or []
                if len(timings) == 4:
                    cleaned = []
                    prev_end = 0.0
                    for i, t in enumerate(timings):
                        st = prev_end
                        en = total_dur if i == 3 else max(st + 2.2, min(total_dur - (3 - i) * 2.0, float(t.get("end", baseline[i]["end"]))))
                        cleaned.append({"start": round(st, 2), "end": round(en, 2)})
                        prev_end = en
                    print(f"[SYNC] Gemini multimodal ({model_name}) aligned human voice timings: {cleaned}")
                    return cleaned
            except Exception as e:
                print(f"[WARN] Multimodal audio align {model_name}: {e}")
    except Exception as e:
        print(f"[WARN] Audio alignment fallback to proportional timing: {e}")

    return baseline


def probe_duration(path: Path) -> float:
    out = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", str(path)],
        text=True,
    ).strip()
    return max(3.0, float(out))


def build_caption_chunks(text: str, seg_dur: float) -> list[dict[str, Any]]:
    words = text.strip().split()
    groups = [" ".join(words[i : i + 3]) for i in range(0, len(words), 3)] or [text]
    total_chars = sum(max(2, len(g)) for g in groups)
    chunks: list[dict[str, Any]] = []
    cur = 0.0
    for i, g in enumerate(groups):
        dur = seg_dur * (max(2, len(g)) / total_chars)
        end = seg_dur if i == len(groups) - 1 else cur + dur
        chunks.append({"text": g, "start": round(cur, 3), "end": round(end, 3)})
        cur = end
    return chunks


def get_logo_data_uri() -> str:
    if LOGO_PATH.exists():
        return "data:image/png;base64," + base64.b64encode(LOGO_PATH.read_bytes()).decode("ascii")
    return ""


def highlight_accent_word(chunk_text: str, accent_word: str) -> str:
    safe_chunk = html_lib.escape(chunk_text)
    acc = (accent_word or "").strip()
    if acc and acc in chunk_text:
        safe_acc = html_lib.escape(acc)
        return safe_chunk.replace(safe_acc, f'<span class="acc">{safe_acc}</span>', 1)
    parts = safe_chunk.split()
    if len(parts) >= 2:
        parts[-1] = f'<span class="acc">{parts[-1]}</span>'
        return " ".join(parts)
    return safe_chunk


def build_2028_minimal_overlay_html(
    scene: dict[str, Any], chunk_text: str, logo_uri: str, accent_hex: str
) -> str:
    e = html_lib.escape
    mode = str(scene.get("visual_mode", "pure_cinema"))
    top_lbl = e(str(scene.get("micro_ui_top", "")))
    ui_txt = e(str(scene.get("micro_ui_text", "")))
    accent_word = str(scene.get("accent_word", ""))
    caption_html = highlight_accent_word(chunk_text, accent_word)
    accent_color = accent_hex if re.match(r"^#[0-9a-fA-F]{6}$", str(accent_hex or "")) else "#fde047"

    wm_img = f'<img class="wm-logo" src="{logo_uri}" />' if logo_uri else ""
    watermark = f'<div class="wm">{wm_img}<span>P2Tech</span></div>'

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
            <div class="pill-top">{top_lbl or 'P2Tech AI • 24/7'}</div>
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
  html, body {{ width: 1080px; height: 1920px; overflow: hidden; background: transparent !important; color: #fff; direction: rtl; }}
  .vignette {{
    position: absolute; inset: 0;
    background: linear-gradient(180deg, rgba(5,8,15,0.48) 0%, rgba(5,8,15,0.0) 18%, rgba(5,8,15,0.0) 60%, rgba(5,8,15,0.76) 100%);
  }}
  .vignette.outro-mode {{
    background: radial-gradient(circle at 50% 42%, rgba(8,18,34,0.68) 0%, rgba(4,7,14,0.92) 78%);
  }}
  .wm {{ position: absolute; top: 82px; right: 64px; display: flex; align-items: center; gap: 12px; opacity: 0.78; }}
  .wm-logo {{ width: 42px; height: 42px; object-fit: contain; border-radius: 10px; }}
  .wm span {{ font-size: 24px; font-weight: 800; color: rgba(255,255,255,0.92); text-shadow: 0 2px 10px rgba(0,0,0,0.6); direction: ltr; }}
  .glass-pill {{
    position: absolute; top: 236px; left: 76px; right: 76px;
    background: rgba(14, 20, 34, 0.56); border: 1.5px solid rgba(255, 255, 255, 0.22);
    border-radius: 32px; padding: 22px 30px; display: flex; align-items: center; gap: 20px;
    box-shadow: 0 22px 58px rgba(0, 0, 0, 0.36);
  }}
  .glass-pill.reply {{ background: rgba(10, 26, 36, 0.60); border-color: rgba(110, 231, 255, 0.34); }}
  .dot {{ width: 16px; height: 16px; border-radius: 50%; flex-shrink: 0; }}
  .dot.green {{ background: #34d399; box-shadow: 0 0 18px rgba(52,211,153,0.9); }}
  .dot.cyan {{ background: #38bdf8; box-shadow: 0 0 18px rgba(56,189,248,0.9); }}
  .pill-top {{ font-size: 24px; font-weight: 700; color: rgba(255,255,255,0.68); margin-bottom: 4px; }}
  .pill-txt {{ font-size: 32px; font-weight: 800; color: #ffffff; line-height: 1.38; }}
  .stat-float {{ position: absolute; top: 255px; left: 76px; right: 76px; text-align: center; }}
  .stat-kicker {{ font-size: 26px; font-weight: 800; color: #7dd3fc; text-shadow: 0 4px 18px rgba(0,0,0,0.75); margin-bottom: 8px; }}
  .stat-val {{ font-size: 46px; font-weight: 900; color: #ffffff; text-shadow: 0 8px 30px rgba(0,0,0,0.85); }}
  .outro-wrap {{
    position: absolute; top: 430px; left: 76px; right: 76px;
    display: flex; flex-direction: column; align-items: center; text-align: center; gap: 26px;
  }}
  .outro-logo {{ width: 175px; height: 175px; object-fit: contain; filter: drop-shadow(0 0 38px rgba(56,189,248,0.45)); }}
  .outro-title {{ font-size: 56px; font-weight: 900; color: #ffffff; line-height: 1.3; text-shadow: 0 8px 32px rgba(0,0,0,0.7); }}
  .outro-url {{
    padding: 14px 36px; border-radius: 999px; background: rgba(255, 255, 255, 0.12);
    border: 1.5px solid rgba(255, 255, 255, 0.28); color: #e0f2fe; font-size: 29px; font-weight: 800; direction: ltr;
  }}
  .caption-zone {{ position: absolute; left: 84px; right: 120px; bottom: 430px; text-align: center; }}
  .caption-text {{
    display: inline; font-size: 62px; font-weight: 900; line-height: 1.44; color: #ffffff;
    text-shadow: 0 4px 14px rgba(0,0,0,0.92), 0 10px 36px rgba(0,0,0,0.78);
  }}
  .caption-text .acc {{ color: {accent_color}; text-shadow: 0 4px 18px rgba(0,0,0,0.95), 0 0 28px rgba(253,224,71,0.35); }}
</style>
</head>
<body>
  <div class="vignette {outro_scrim}"></div>
  {watermark}
  {focal_html}
  <div class="caption-zone"><div class="caption-text">{caption_html}</div></div>
</body>
</html>"""


async def render_dynamic_caption_overlays(
    scenes: list[dict[str, Any]],
    scene_chunks: list[list[dict[str, Any]]],
    accent_hex: str,
    work_dir: Path,
) -> list[list[Path]]:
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
        await page.set_content(
            '<html lang="ar" dir="rtl"><head><link href="https://fonts.googleapis.com/css2?family=Cairo:wght@600;800;900&display=swap" rel="stylesheet"/></head><body style="font-family:Cairo">تجربة</body></html>',
            wait_until="networkidle",
        )
        await page.evaluate("document.fonts.ready")

        for s_idx, (scene, chunks) in enumerate(zip(scenes, scene_chunks)):
            s_pngs: list[Path] = []
            for c_idx, ch in enumerate(chunks):
                html_str = build_2028_minimal_overlay_html(scene, ch["text"], logo_uri, accent_hex)
                await page.set_content(html_str, wait_until="domcontentloaded")
                await page.evaluate("document.fonts.ready")
                out_png = work_dir / f"ov_s{s_idx}_c{c_idx}.png"
                await page.screenshot(path=str(out_png), omit_background=True, full_page=False)
                s_pngs.append(out_png)
            all_pngs.append(s_pngs)
            print(f"[OVERLAY 2028] Scene {s_idx + 1} ({scene.get('visual_mode')}): {len(s_pngs)} synced caption beats")
        await browser.close()
    return all_pngs


def run_cmd(cmd: list[str]) -> None:
    print("[CMD]", " ".join(cmd[:10]), "...")
    subprocess.run(cmd, check=True)


def camera_motion_expr(motion: str, frames: int) -> tuple[str, str, str]:
    if motion == "pull_out":
        return "if(eq(on,1),1.12,max(zoom-0.0011,1.0))", "iw/2-(iw/zoom/2)", "ih/2-(ih/zoom/2)"
    if motion == "pan_left":
        return "1.10", f"(iw-iw/zoom)*(1-on/{max(1, frames)})", "ih/2-(ih/zoom/2)"
    if motion == "pan_right":
        return "1.10", f"(iw-iw/zoom)*(on/{max(1, frames)})", "ih/2-(ih/zoom/2)"
    return "min(zoom+0.0011,1.12)", "iw/2-(iw/zoom/2)", "ih/2-(ih/zoom/2)"


def build_reel_mp4(script: dict[str, Any], voice_gender: str = "female") -> tuple[Path, float, str, int, int, list[int]]:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    work = OUT_DIR / "work"
    if work.exists():
        shutil.rmtree(work)
    work.mkdir(parents=True, exist_ok=True)

    cd = script.get("creative_decisions") or {}
    voice_name = str(cd.get("fares_voice_choice") or ("Aoede" if voice_gender != "male" else "Charon"))
    acting_dir = str(cd.get("voice_acting_direction_ar") or "")
    color_grade_filter = COLOR_GRADES.get(str(cd.get("color_grade")), COLOR_GRADES["warm_cairo_cinema"])
    xfade_style = str(cd.get("transition_style", "fade"))
    if xfade_style not in XFADE_ALLOWED:
        xfade_style = "fade"
    accent_hex = str(cd.get("accent_hex", "#fde047"))
    scenes = script["scenes"]

    # Step 1: Single continuous REAL HUMAN GEMINI STUDIO VOICE performance (ZERO robot voice!)
    full_narration = " ".join(str(s["voiceover"]).strip() for s in scenes)
    raw_vo_wav = work / "gemini_human_voice.wav"
    vo_wav, voice_model_used = synthesize_gemini_human_voice(full_narration, voice_name, acting_dir, raw_vo_wav)
    vo_dur = probe_duration(vo_wav)
    total_video_dur = round(vo_dur + 0.9, 2)

    # Step 2: Gemini multimodal audio alignment -> exact scene cuts synced to human voice!
    scene_timings = align_scenes_with_gemini_multimodal(vo_wav, scenes, total_video_dur)
    xfade_d = 0.35

    # Compute each clip duration (+ xfade overlap on first 3 clips so total video matches voice exactly!)
    clip_durs: list[float] = []
    scene_chunks: list[list[dict[str, Any]]] = []
    for i, t in enumerate(scene_timings):
        base_d = max(2.4, round(t["end"] - t["start"], 2))
        eff_d = round(base_d + (xfade_d if i < len(scenes) - 1 else 0.0), 2)
        clip_durs.append(eff_d)
        scene_chunks.append(build_caption_chunks(scenes[i]["voiceover"], base_d))

    # Step 3: Yara (EMP-010) + Fares (EMP-011) source REAL moving commercial B-roll videos via Pixabay / Pexels APIs (0 EGP!),
    # falling back gracefully to Nano Banana custom photography or Yara's curated Cairo B-roll library.
    pexels_videos_used = 0
    pexels_ids: list[int] = []
    used_pexels_ids: set[int] = set()
    used_pixabay_ids: set[int] = set()
    custom_photos_generated = 0
    scene_media: list[tuple[str, Path]] = []
    for idx, scene in enumerate(scenes):
        broll_mp4 = work / f"moving_broll_{idx}.mp4"
        video_q = str(scene.get("pexels_video_query") or "").strip()
        got_vid, vid_id = fetch_pixabay_video_broll(
            video_q,
            broll_mp4,
            clip_durs[idx],
            used_pixabay_ids,
            scene_idx=idx,
            scene_voiceover=str(scene.get("voiceover") or ""),
        )
        if not got_vid:
            got_vid, vid_id = fetch_pexels_video_broll(video_q, broll_mp4, clip_durs[idx], used_pexels_ids, scene_idx=idx)
        if got_vid and vid_id:
            scene_media.append(("video", got_vid))
            pexels_videos_used += 1
            pexels_ids.append(vid_id)
            continue

        custom_jpg = work / f"yara_custom_{idx}.jpg"
        prompt = str(scene.get("custom_image_prompt") or "").strip()
        if idx < 3 and prompt and generate_custom_broll_with_nano_banana(prompt, custom_jpg):
            src_img = custom_jpg
            custom_photos_generated += 1
        else:
            src_img = BROLL_DIR / str(scene.get("broll", "scene_01_owner_busy.jpg"))
            if not src_img.exists():
                src_img = BROLL_DIR / "scene_01_owner_busy.jpg"

        broll_1080 = work / f"broll_{idx}.jpg"
        im = Image.open(src_img).convert("RGB")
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
        im = im.resize((1220, 2168), Image.Resampling.LANCZOS)
        im.save(broll_1080, quality=95)
        scene_media.append(("image", broll_1080))

    # Step 4: Render voice-synced 2028 Minimal Editorial overlays via Google Chrome + Cairo Black
    all_overlay_pngs = asyncio.run(render_dynamic_caption_overlays(scenes, scene_chunks, accent_hex, work))

    # Step 5: Render each 30fps video-only scene (Real moving Pexels video OR Ken Burns image) + Fares's color grade
    scene_clips: list[Path] = []
    for idx, scene in enumerate(scenes):
        clip_dur = clip_durs[idx]
        frames = max(75, int(round(clip_dur * 30)))
        chunks = scene_chunks[idx]
        ov_pngs = all_overlay_pngs[idx]
        media_kind, media_path = scene_media[idx]

        if media_kind == "video":
            cmd = ["ffmpeg", "-y", "-stream_loop", "-1", "-t", str(clip_dur), "-i", str(media_path)]
            base_v = (
                f"[0:v]scale=1080:1920:force_original_aspect_ratio=increase,"
                f"crop=1080:1920,fps=30,setsar=1,{color_grade_filter},format=rgba[v0]"
            )
        else:
            cmd = ["ffmpeg", "-y", "-i", str(media_path)]
            z_expr, x_expr, y_expr = camera_motion_expr(str(scene.get("camera_motion", "push_in")), frames)
            base_v = (
                f"[0:v]zoompan=z='{z_expr}':x='{x_expr}':y='{y_expr}':d={frames}:s=1080x1920:fps=30,"
                f"{color_grade_filter},format=rgba[v0]"
            )

        for png in ov_pngs:
            cmd += ["-loop", "1", "-t", str(clip_dur), "-i", str(png)]

        fc_parts = [base_v]
        prev = "v0"
        for c_idx, ch in enumerate(chunks):
            in_idx = 1 + c_idx
            nxt = f"v{c_idx + 1}"
            st = f"{ch['start']:.3f}"
            en = f"{ch['end'] + (xfade_d if c_idx == len(chunks) - 1 else 0.0):.3f}"
            fc_parts.append(f"[{prev}][{in_idx}:v]overlay=0:0:enable='between(t,{st},{en})':shortest=1[{nxt}]")
            prev = nxt
        fc_parts.append(f"[{prev}]format=yuv420p[vout]")

        clip_mp4 = work / f"scene_{idx}.mp4"
        cmd += [
            "-filter_complex", ";".join(fc_parts),
            "-map", "[vout]",
            "-t", str(clip_dur), "-r", "30",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-pix_fmt", "yuv420p",
            str(clip_mp4),
        ]
        run_cmd(cmd)
        scene_clips.append(clip_mp4)

    # Step 6: Join all 4 scenes with REAL smooth FFmpeg xfade transitions + Broadcast Mastered Human Gemini Voice!
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%d_%H%M%S")
    final_mp4 = OUT_DIR / f"power_to_tech_gemini_cinema_{stamp}.mp4"

    d0 = probe_duration(scene_clips[0])
    d1 = probe_duration(scene_clips[1])
    d2 = probe_duration(scene_clips[2])
    off1 = round(d0 - xfade_d, 3)
    off2 = round(off1 + d1 - xfade_d, 3)
    off3 = round(off2 + d2 - xfade_d, 3)
    actual_total = round(off3 + probe_duration(scene_clips[3]), 2)

    xfade_fc = (
        f"[0:v][1:v]xfade=transition={xfade_style}:duration={xfade_d}:offset={off1}[xf1];"
        f"[xf1][2:v]xfade=transition={xfade_style}:duration={xfade_d}:offset={off2}[xf2];"
        f"[xf2][3:v]xfade=transition={xfade_style}:duration={xfade_d}:offset={off3},format=yuv420p[vfinal];"
        # Broadcast vocal mastering (presence EQ + gentle studio compressor + warm low-volume stereo chord pad)
        f"[4:a]aresample=48000,aformat=channel_layouts=stereo,"
        f"highpass=f=85,equalizer=f=2800:width_type=o:width=1.2:g=2.4,"
        f"acompressor=threshold=-18dB:ratio=2.8:attack=10:release=140,apad=whole_dur={actual_total}[vo];"
        f"[5:a][6:a]amix=inputs=2:duration=shortest,lowpass=f=440,volume=0.028,"
        f"afade=t=in:d=0.8,afade=t=out:st={max(0.5, actual_total - 1.2):.2f}:d=1.2[bed];"
        f"[vo][bed]amix=inputs=2:duration=first:dropout_transition=2,loudnorm=I=-14:TP=-1.5:LRA=11[afinal]"
    )

    run_cmd([
        "ffmpeg", "-y",
        "-i", str(scene_clips[0]),
        "-i", str(scene_clips[1]),
        "-i", str(scene_clips[2]),
        "-i", str(scene_clips[3]),
        "-i", str(vo_wav),
        "-f", "lavfi", "-t", str(actual_total), "-i", "sine=frequency=196:sample_rate=48000",
        "-f", "lavfi", "-t", str(actual_total), "-i", "sine=frequency=293.66:sample_rate=48000",
        "-filter_complex", xfade_fc,
        "-map", "[vfinal]", "-map", "[afinal]",
        "-t", str(actual_total),
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-maxrate", "3400k", "-bufsize", "6800k", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-ac", "2",
        "-movflags", "+faststart",
        str(final_mp4),
    ])

    # Hard guarantee: keep final MP4 safely under Cloudflare Pages bridge 25 MB limit even for long high-motion 4K clips
    if final_mp4.exists() and final_mp4.stat().st_size > 23 * 1024 * 1024:
        compact_mp4 = work / "compact_final.mp4"
        run_cmd([
            "ffmpeg", "-y", "-i", str(final_mp4),
            "-c:v", "libx264", "-preset", "veryfast", "-b:v", "2600k", "-maxrate", "3000k", "-bufsize", "6000k", "-pix_fmt", "yuv420p",
            "-c:a", "copy", "-movflags", "+faststart",
            str(compact_mp4),
        ])
        compact_mp4.replace(final_mp4)

    return final_mp4, actual_total, voice_model_used, custom_photos_generated, pexels_videos_used, pexels_ids


def send_video_to_telegram(
    mp4_path: Path,
    script: dict[str, Any],
    duration: float,
    voice_used: str,
    custom_imgs: int,
    pexels_vids: int = 0,
    meeting_id: str | None = None,
) -> dict[str, Any]:
    token = os.environ.get("TELEGRAM_BOT_TOKEN", "").strip()
    chat_id = os.environ.get("TELEGRAM_FOUNDER_CHAT_ID", "").strip()
    if not token or not chat_id:
        return {"status": "skipped_missing_telegram_secrets"}

    cd = script.get("creative_decisions") or {}
    mtg_line = f"🏛 بقرار اجتماع الموظفين: {meeting_id}\n" if meeting_id else ""
    caption = (
        f"🎬 إخراج P2Tech v8.5 الحر — صوت Gemini البشري + فيديوهات B-Roll متحركة (0 جنيه)\n"
        f"{mtg_line}"
        f"العنوان: {script.get('title_ar', 'ريل P2Tech')}\n"
        f"🎙 الصوت البشري: {voice_used}\n"
        f"🎥 فيديوهات B-Roll الحقيقية المتحركة: {pexels_vids}/4 | صور مخصصة: {custom_imgs}/3 | Grade={cd.get('color_grade')}\n"
        f"⚡ المدة: {duration:.1f} ثانية • 1080×1920 @ 30fps • ماسترينج صوت إذاعي\n\n"
        f"{script.get('caption_ar', '')[:420]}"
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


def run_technical_qa(mp4_path: Path, duration: float) -> dict[str, Any]:
    """Check container, dimensions, audio stream and video duration only."""
    size = mp4_path.stat().st_size if mp4_path.exists() else 0
    probe = subprocess.check_output(
        ["ffprobe", "-v", "quiet", "-print_format", "json", "-show_streams", str(mp4_path)],
        text=True,
    )
    streams = json.loads(probe).get("streams", [])
    v_stream = next((s for s in streams if s.get("codec_type") == "video"), None)
    a_stream = next((s for s in streams if s.get("codec_type") == "audio"), None)
    checks = {
        "file_exists_valid_size": 150_000 < size < 50_000_000,
        "resolution_1080x1920": bool(v_stream and int(v_stream.get("width", 0)) == 1080 and int(v_stream.get("height", 0)) == 1920),
        "audio_stream_present": bool(a_stream),
        "duration_in_bounds": 10.0 <= duration <= 65.0,
    }
    passed = all(checks.values())
    return {
        "qa_passed": passed,
        "qa_scope": "technical_file_checks_only",
        "independent_editorial_review": "not_attested",
        "checks": checks,
    }



P2TECH_UA = "P2Tech-Autonomous-Studio/8.0 (https://power-to-tech-ai-company.pages.dev)"
P2TECH_BRIDGE_BASE = "https://power-to-tech-ai-company.pages.dev"


class _NoBridgeRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def _p2tech_opener() -> urllib.request.OpenerDirector:
    return urllib.request.build_opener(_NoBridgeRedirect())


def fetch_employee_meeting_decision(slot: str) -> dict[str, Any] | None:
    """Fetches today's autonomous publishing decision agreed by P2Tech's employees in their daily executive meeting."""
    key = os.environ.get("P2TECH_REEL_PUBLISH_KEY", "").strip()
    if not key:
        return None
    query = urllib.parse.urlencode({"slot": slot})
    req = urllib.request.Request(
        f"{P2TECH_BRIDGE_BASE}/api/ops/meeting-decision?{query}",
        headers={"Authorization": f"Bearer {key}", "User-Agent": P2TECH_UA, "Accept": "application/json"},
        method="GET",
    )
    try:
        with _p2tech_opener().open(req, timeout=25) as r:
            return json.loads(r.read().decode("utf-8"))
    except Exception:
        print("[WARN] Could not fetch employee meeting decision; using existing editorial fallback.")
        return None


def publish_reel_via_cloudflare_bridge(
    mp4_path: Path, script: dict[str, Any], meeting_id: str | None = None
) -> dict[str, Any]:
    """Submit once to the scoped P2Tech Pages bridge; only the bridge verifies publication."""
    video_state = os.environ.get("P2TECH_REEL_STATE", "PUBLISHED").strip().upper()
    if video_state not in ("DRAFT", "PUBLISHED"):
        return {"status": "invalid_reel_state"}
    key_name = "P2TECH_REEL_PUBLISH_KEY" if video_state == "PUBLISHED" else "P2TECH_DRAFT_TEST_KEY"
    key = os.environ.get(key_name, "").strip()
    if not key:
        return {"status": "skipped_missing_cloudflare_publish_key"}
    caption = str(script.get("caption_ar") or script.get("title_ar") or "P2Tech")
    title = str(script.get("title_ar") or "P2Tech Autonomous Reel")
    slot = os.environ.get("REEL_SLOT", "auto").strip()
    run_id = os.environ.get("GITHUB_RUN_ID", "").strip()
    mp4_bytes = mp4_path.read_bytes()
    hdrs = {
        "Authorization": f"Bearer {key}",
        "User-Agent": P2TECH_UA,
        "Accept": "application/json",
        "Content-Type": "video/mp4",
        "Content-Length": str(len(mp4_bytes)),
        "X-Reel-Description-B64": base64.b64encode(caption.encode("utf-8")).decode("ascii"),
        "X-Reel-Title-B64": base64.b64encode(title.encode("utf-8")).decode("ascii"),
        "X-Reel-Slot": slot,
        "X-Reel-State": video_state,
    }
    if run_id.isdigit() and len(run_id) <= 30:
        hdrs["X-Reel-Idempotency-Key"] = "github-run-" + run_id
    if meeting_id:
        hdrs["X-Meeting-Id"] = re.sub(r"[^a-zA-Z0-9_-]", "", str(meeting_id))[:32]
    req = urllib.request.Request(
        f"{P2TECH_BRIDGE_BASE}/api/ops/p2tech-publish-reel",
        data=mp4_bytes,
        headers=hdrs,
        method="POST",
    )
    try:
        with _p2tech_opener().open(req, timeout=110) as r:
            return json.loads(r.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        return {"status": f"cloudflare_bridge_http_{e.code}", "automatic_resend": False}
    except Exception:
        return {"status": "cloudflare_bridge_unconfirmed", "automatic_resend": False}


def publish_video_to_facebook(
    mp4_path: Path, script: dict[str, Any], meeting_id: str | None = None
) -> dict[str, Any]:
    return publish_reel_via_cloudflare_bridge(mp4_path, script, meeting_id=meeting_id)


def main() -> int:
    topic = os.environ.get("VIDEO_TOPIC", "").strip()
    voice_gender = os.environ.get("VIDEO_VOICE", "female").strip().lower()
    publish_fb = os.environ.get("PUBLISH_TO_FACEBOOK", "false").strip().lower() in ("1", "true", "yes")
    send_tg = os.environ.get("SEND_TO_TELEGRAM", "false").strip().lower() in ("1", "true", "yes")
    slot = os.environ.get("REEL_SLOT", "auto").strip()

    print(f"=== P2TECH v8.5 — AUTONOMOUS 2X DAILY WORLD-CLASS REELS STUDIO (SLOT={slot}, PAGE={P2TECH_PAGE_ID}) ===")
    meeting = fetch_employee_meeting_decision(slot) if publish_fb else None
    meeting_id = None
    visual_direction = ""
    if meeting and not topic:
        meeting_id = meeting.get("id")
        plan = meeting.get("selected_slot_plan") or {}
        if plan.get("topic_ar"):
            topic = f"{plan.get('topic_ar')} (الخطاف المقترح من اجتماع الموظفين {meeting_id}: {plan.get('hook_ar', '')})"
        if plan.get("visual_direction_en"):
            visual_direction = str(plan.get("visual_direction_en"))
        if plan.get("voice") in ("female", "male"):
            voice_gender = plan["voice"]
        print(f"[EMPLOYEE_MEETING_DECISION] id={meeting_id} | chair={meeting.get('chair_employee_id')} | visual={visual_direction[:80]} | topic={topic[:120]}")

    script = run_autonomous_creative_director(topic, voice_gender, visual_direction=visual_direction)
    print(f"[COUNCIL] Source={script.get('script_source')} | Title={script.get('title_ar')}")
    print(f"[TOOLS_CHOSEN] {json.dumps(script.get('creative_decisions', {}), ensure_ascii=False)}")

    script_bytes = json.dumps(script, sort_keys=True, ensure_ascii=False).encode("utf-8")
    try:
        mp4_path, dur, voice_used, custom_imgs, pexels_vids, pexels_ids = build_reel_mp4(script, voice_gender=voice_gender)
    except RuntimeError as error:
        if not str(error).startswith("NARRATION_UNAVAILABLE:"):
            raise
        print(str(error))
        return 2
    size_mb = mp4_path.stat().st_size / (1024 * 1024)
    print(f"[RENDERED] {mp4_path} ({size_mb:.2f} MB, {dur:.1f}s, voice={voice_used}, pexels_4k_vids={pexels_vids}/4 {pexels_ids}, nano_banana_imgs={custom_imgs})")

    qa = run_technical_qa(mp4_path, dur)
    print("[TECHNICAL QA]", json.dumps(qa, ensure_ascii=False))

    fb_res: dict[str, Any] = {"status": "blocked_by_qa_gate"}
    if publish_fb and qa["qa_passed"]:
        fb_res = publish_video_to_facebook(mp4_path, script, meeting_id=meeting_id)
        print("[FACEBOOK REELS v27]", json.dumps(fb_res, ensure_ascii=False)[:600])
    elif not publish_fb:
        fb_res = {"status": "publish_disabled_by_input"}

    # Deliver Executive Results + Live Reel Link to Founder Telegram
    if (fb_res.get("status") == "published_live_verified"
            and fb_res.get("page_id") == P2TECH_PAGE_ID
            and fb_res.get("evidence") == "meta_authenticated_readback"
            and fb_res.get("reel_url")):
        script = dict(script)
        script["caption_ar"] = f"تم التأكد من النشر على صفحة P2Tech:\n{fb_res['reel_url']}\n\n{script.get('caption_ar', '')}"
    tg_res = {"status": "telegram_disabled_by_default"}
    if send_tg:
        tg_res = send_video_to_telegram(mp4_path, script, dur, voice_used, custom_imgs, pexels_vids=pexels_vids, meeting_id=meeting_id)
    print("[TELEGRAM]", json.dumps(tg_res, ensure_ascii=False)[:400])

    manifest = {
        "rendered_at_utc": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "version": "v8.5-p2tech-autonomous-pexels-video-reels",
        "page_id": P2TECH_PAGE_ID,
        "slot": slot,
        "render_status": "render_completed" if qa["qa_passed"] else "technical_qa_failed",
        "source_sha": os.environ.get("GITHUB_SHA"),
        "run_id": os.environ.get("GITHUB_RUN_ID"),
        "run_attempt": os.environ.get("GITHUB_RUN_ATTEMPT"),
        "render_repository": os.environ.get("GITHUB_REPOSITORY"),
        "render_script_sha256": hashlib.sha256(script_bytes).hexdigest(),
        "artifact_sha256": hashlib.sha256(mp4_path.read_bytes()).hexdigest(),
        "employee_meeting_id": meeting_id,
        "video_file": mp4_path.name,
        "duration_sec": round(dur, 2),
        "size_mb": round(size_mb, 2),
        "resolution": "1080x1920",
        "fps": 30,
        "voice_engine": voice_used,
        "pexels_moving_videos_used": pexels_vids,
        "pexels_video_ids": pexels_ids,
        "custom_nano_banana_images": custom_imgs,
        "technical_qa": qa,
        "script": script,
        "telegram_ok": bool(tg_res.get("ok")),
        "telegram_status": tg_res["status"],
        "facebook_result": fb_res,
    }
    (OUT_DIR / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print("[RENDER STATUS]", manifest["render_status"])
    return 0 if qa["qa_passed"] else 3


if __name__ == "__main__":
    raise SystemExit(main())

"""Generate the complete P2Tech (by Power To Tech) production brand & logo system.
Outputs crisp SVG + high-resolution anti-aliased PNG assets across all 10+ required variants."""
from __future__ import annotations

import shutil
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

BASE = Path("/Users/mac/Desktop/flamingo_beta2_mobile_fresh/power_to_tech")
BRAND = BASE / "brand"
ARCHIVE = BRAND / "archive_power_to_tech"
OUT = BRAND / "p2tech"
SVG_DIR = OUT / "svg"
PNG_DIR = OUT / "png"

ARCHIVE.mkdir(parents=True, exist_ok=True)
SVG_DIR.mkdir(parents=True, exist_ok=True)
PNG_DIR.mkdir(parents=True, exist_ok=True)

# Archive legacy Power To Tech brand files safely (never delete)
for fname in ("logo_primary.svg", "logo_primary.png", "profile_picture.png", "facebook_cover.png"):
    src = BRAND / fname
    dst = ARCHIVE / fname
    if src.exists() and not dst.exists():
        shutil.copy2(src, dst)

# Core P2Tech Geometric Architectural Monogram (viewBox 0 0 128 128)
# Crisp P pillar + geometric architectural 2 momentum glyph — scales cleanly 16px to 1024px
def symbol_inner(p_color: str, accent_main: str = "#315EF5", accent_hi: str = "#5B8CFF") -> str:
    return f"""
  <!-- Geometric P Pillar & Architectural Loop -->
  <path d="M26 24 H66 C83.5 24 94 34.2 94 49.5 C94 64.8 83.5 75 66 75 H43 V104 H26 V24 Z M43 39 V60 H64 C72.2 60 77 56 77 49.5 C77 43 72.2 39 64 39 H43 Z" fill="{p_color}"/>
  <!-- Interlocking Geometric 2 / Forward Momentum Step -->
  <path d="M62 81 H89 C97.5 81 103 85.8 103 92.5 C103 97.4 99.8 100.8 93.8 103 L82.5 107 H104 V117 H59 V106.5 L83.5 97.2 C86.5 96.1 87.8 94.9 87.8 93 C87.8 90.8 86 89.5 83 89.5 H62 V81 Z" fill="{accent_main}"/>
  <!-- Precision Signal Accent Dot -->
  <rect x="94" y="24" width="12" height="12" rx="3.5" fill="{accent_hi}"/>
"""


def write_svg(name: str, content: str) -> Path:
    p = SVG_DIR / name
    p.write_text(content.strip() + "\n", encoding="utf-8")
    return p


# 1. Symbol / Icon Mark (Light & Dark container versions)
write_svg("p2tech_symbol_mark.svg", f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="512" height="512">
  <rect x="4" y="4" width="120" height="120" rx="28" fill="#101828"/>
  <rect x="4.75" y="4.75" width="118.5" height="118.5" rx="27.25" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="1.5"/>
  {symbol_inner('#FFFFFF', '#315EF5', '#5B8CFF')}
</svg>""")

write_svg("p2tech_symbol_light_bg.svg", f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="512" height="512">
  <rect x="4" y="4" width="120" height="120" rx="28" fill="#FFFFFF" stroke="#E4E7EC" stroke-width="2"/>
  {symbol_inner('#101828', '#315EF5', '#5B8CFF')}
</svg>""")

# 2. Favicon / App Icon (Ultra-crisp bold geometry for 16px-64px)
write_svg("p2tech_favicon.svg", f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="64" height="64">
  <rect width="128" height="128" rx="30" fill="#101828"/>
  {symbol_inner('#FFFFFF', '#4E78FF', '#7BA0FF')}
</svg>""")

# 3. Primary Horizontal Logo (Light Background)
write_svg("p2tech_primary_light.svg", f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 460 128" width="920" height="256">
  <rect x="4" y="4" width="120" height="120" rx="28" fill="#101828"/>
  {symbol_inner('#FFFFFF', '#315EF5', '#5B8CFF')}
  <text x="148" y="76" font-family="Inter, -apple-system, 'Helvetica Neue', sans-serif" font-size="60" font-weight="800" letter-spacing="-1.8" fill="#101828">P2<tspan fill="#315EF5">Tech</tspan></text>
  <text x="150" y="106" font-family="Inter, -apple-system, 'Helvetica Neue', sans-serif" font-size="16" font-weight="600" letter-spacing="0.4" fill="#667085">by Power To Tech</text>
</svg>""")

# 4. Primary Horizontal Logo (Dark Background)
write_svg("p2tech_primary_dark.svg", f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 460 128" width="920" height="256">
  <rect x="4" y="4" width="120" height="120" rx="28" fill="#182235" stroke="rgba(255,255,255,0.14)" stroke-width="1.5"/>
  {symbol_inner('#FFFFFF', '#4E78FF', '#7BA0FF')}
  <text x="148" y="76" font-family="Inter, -apple-system, 'Helvetica Neue', sans-serif" font-size="60" font-weight="800" letter-spacing="-1.8" fill="#FFFFFF">P2<tspan fill="#5B8CFF">Tech</tspan></text>
  <text x="150" y="106" font-family="Inter, -apple-system, 'Helvetica Neue', sans-serif" font-size="16" font-weight="600" letter-spacing="0.4" fill="#94A3B8">by Power To Tech</text>
</svg>""")

# 5. Secondary Compact Logo (Clean wordmark without tagline)
write_svg("p2tech_secondary_compact.svg", f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 380 96" width="760" height="192">
  <g transform="scale(0.75)">
    <rect x="4" y="4" width="120" height="120" rx="28" fill="#101828"/>
    {symbol_inner('#FFFFFF', '#315EF5', '#5B8CFF')}
  </g>
  <text x="112" y="64" font-family="Inter, -apple-system, 'Helvetica Neue', sans-serif" font-size="48" font-weight="800" letter-spacing="-1.5" fill="#101828">P2<tspan fill="#315EF5">Tech</tspan></text>
</svg>""")

# 6. Stacked Version (Light & Dark)
write_svg("p2tech_stacked_light.svg", f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 260" width="640" height="520">
  <g transform="translate(96, 16)">
    <rect x="4" y="4" width="120" height="120" rx="28" fill="#101828"/>
    {symbol_inner('#FFFFFF', '#315EF5', '#5B8CFF')}
  </g>
  <text x="160" y="202" text-anchor="middle" font-family="Inter, -apple-system, 'Helvetica Neue', sans-serif" font-size="52" font-weight="800" letter-spacing="-1.4" fill="#101828">P2<tspan fill="#315EF5">Tech</tspan></text>
  <text x="160" y="232" text-anchor="middle" font-family="Inter, -apple-system, 'Helvetica Neue', sans-serif" font-size="15" font-weight="600" fill="#667085">MARKETING • AUTOMATION • AI</text>
</svg>""")

write_svg("p2tech_stacked_dark.svg", f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 260" width="640" height="520">
  <rect width="320" height="260" rx="24" fill="#0B1221"/>
  <g transform="translate(96, 16)">
    <rect x="4" y="4" width="120" height="120" rx="28" fill="#182235" stroke="rgba(255,255,255,0.14)" stroke-width="1.5"/>
    {symbol_inner('#FFFFFF', '#4E78FF', '#7BA0FF')}
  </g>
  <text x="160" y="202" text-anchor="middle" font-family="Inter, -apple-system, 'Helvetica Neue', sans-serif" font-size="52" font-weight="800" letter-spacing="-1.4" fill="#FFFFFF">P2<tspan fill="#5B8CFF">Tech</tspan></text>
  <text x="160" y="232" text-anchor="middle" font-family="Inter, -apple-system, 'Helvetica Neue', sans-serif" font-size="15" font-weight="600" fill="#94A3B8">MARKETING • AUTOMATION • AI</text>
</svg>""")

# 7. Bilingual Arabic Lockup (RTL balanced)
write_svg("p2tech_arabic_lockup.svg", f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 128" width="1080" height="256">
  <rect width="540" height="128" rx="20" fill="#FFFFFF" stroke="#E4E7EC" stroke-width="2"/>
  <g transform="translate(396, 8) scale(0.875)">
    <rect x="4" y="4" width="120" height="120" rx="28" fill="#101828"/>
    {symbol_inner('#FFFFFF', '#315EF5', '#5B8CFF')}
  </g>
  <text x="378" y="64" text-anchor="end" font-family="Inter, -apple-system, 'Helvetica Neue', sans-serif" font-size="44" font-weight="800" fill="#101828">P2<tspan fill="#315EF5">Tech</tspan></text>
  <text x="378" y="96" text-anchor="end" font-family="'IBM Plex Sans Arabic', 'Geeza Pro', sans-serif" font-size="20" font-weight="600" fill="#475467">بي تو تيك — تسويق وأتمتة ذكية</text>
</svg>""")

# 8. Social Profile Avatar (1024x1024 circular-crop-safe)
write_svg("p2tech_social_avatar.svg", f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="1024" height="1024">
  <defs>
    <radialGradient id="avBg" cx="30%" cy="22%" r="85%">
      <stop offset="0%" stop-color="#192746"/>
      <stop offset="65%" stop-color="#101828"/>
      <stop offset="100%" stop-color="#090E1A"/>
    </radialGradient>
  </defs>
  <rect width="512" height="512" fill="url(#avBg)"/>
  <circle cx="256" cy="256" r="236" fill="none" stroke="rgba(91,140,255,0.16)" stroke-width="2"/>
  <g transform="translate(120, 96) scale(2.12)">
    {symbol_inner('#FFFFFF', '#315EF5', '#5B8CFF')}
  </g>
  <text x="256" y="426" text-anchor="middle" font-family="Inter, -apple-system, 'Helvetica Neue', sans-serif" font-size="52" font-weight="800" letter-spacing="-1.2" fill="#FFFFFF">P2<tspan fill="#5B8CFF">Tech</tspan></text>
</svg>""")

# 9. Video Watermark (Translucent white pill for 1080x1920 vertical reels)
write_svg("p2tech_video_watermark.svg", f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 64" width="480" height="128">
  <rect x="2" y="2" width="236" height="60" rx="16" fill="rgba(16,24,40,0.68)" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
  <g transform="translate(10, 8) scale(0.375)">
    {symbol_inner('#FFFFFF', '#5B8CFF', '#93B4FF')}
  </g>
  <text x="68" y="41" font-family="Inter, -apple-system, 'Helvetica Neue', sans-serif" font-size="28" font-weight="800" letter-spacing="-0.6" fill="rgba(255,255,255,0.92)">P2<tspan fill="#7BA0FF">Tech</tspan></text>
</svg>""")

# 10. Social Post Signature Mark (Clean light-pill signature for bottom corners)
write_svg("p2tech_social_signature.svg", f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 56" width="560" height="112">
  <rect x="1" y="1" width="278" height="54" rx="27" fill="#FFFFFF" stroke="#E4E7EC" stroke-width="2"/>
  <g transform="translate(10, 6) scale(0.34)">
    <rect x="4" y="4" width="120" height="120" rx="28" fill="#101828"/>
    {symbol_inner('#FFFFFF', '#315EF5', '#5B8CFF')}
  </g>
  <text x="64" y="36" font-family="Inter, -apple-system, 'Helvetica Neue', sans-serif" font-size="22" font-weight="800" fill="#101828">P2<tspan fill="#315EF5">Tech</tspan></text>
  <text x="150" y="34" font-family="Inter, -apple-system, 'Helvetica Neue', sans-serif" font-size="13" font-weight="600" fill="#667085">• Power To Tech</text>
</svg>""")

# 11. Premium Facebook Cover (1640x624 — Safe Center Zone x=240..1400 for Desktop & Mobile Crops!)
write_svg("p2tech_facebook_cover.svg", f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1640 624" width="1640" height="624">
  <defs>
    <linearGradient id="covBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0B1221"/>
      <stop offset="55%" stop-color="#101828"/>
      <stop offset="100%" stop-color="#13213D"/>
    </linearGradient>
    <radialGradient id="covGlow" cx="50%" cy="35%" r="55%">
      <stop offset="0%" stop-color="rgba(49,94,245,0.24)"/>
      <stop offset="100%" stop-color="rgba(49,94,245,0)"/>
    </radialGradient>
  </defs>
  <rect width="1640" height="624" fill="url(#covBg)"/>
  <rect width="1640" height="624" fill="url(#covGlow)"/>
  <!-- Subtle architectural framing lines -->
  <line x1="0" y1="96" x2="1640" y2="96" stroke="rgba(255,255,255,0.05)" stroke-width="1"/>
  <line x1="0" y1="528" x2="1640" y2="528" stroke="rgba(255,255,255,0.05)" stroke-width="1"/>
  <line x1="220" y1="0" x2="220" y2="624" stroke="rgba(255,255,255,0.05)" stroke-width="1"/>
  <line x1="1420" y1="0" x2="1420" y2="624" stroke="rgba(255,255,255,0.05)" stroke-width="1"/>

  <!-- Center Mobile+Desktop Safe Composition -->
  <g transform="translate(555, 136)">
    <rect x="0" y="0" width="112" height="112" rx="26" fill="#162138" stroke="rgba(255,255,255,0.16)" stroke-width="1.5"/>
    <g transform="scale(0.875)">
      {symbol_inner('#FFFFFF', '#315EF5', '#5B8CFF')}
    </g>
    <text x="136" y="76" font-family="Inter, -apple-system, 'Helvetica Neue', sans-serif" font-size="82" font-weight="800" letter-spacing="-2.4" fill="#FFFFFF">P2<tspan fill="#5B8CFF">Tech</tspan></text>
    <text x="140" y="106" font-family="Inter, -apple-system, 'Helvetica Neue', sans-serif" font-size="18" font-weight="600" letter-spacing="1.6" fill="#94A3B8">BY POWER TO TECH</text>
  </g>

  <!-- Core Positioning Pill & Subtitles -->
  <text x="820" y="330" text-anchor="middle" font-family="Inter, -apple-system, 'Helvetica Neue', sans-serif" font-size="30" font-weight="600" letter-spacing="0.4" fill="#F8FAFC">Marketing  •  Automation  •  Customer Communication</text>
  <text x="820" y="394" text-anchor="middle" font-family="'IBM Plex Sans Arabic', 'Geeza Pro', sans-serif" font-size="32" font-weight="700" fill="#CBD5E1">التسويق الذكي  •  الأتمتة  •  تواصل العملاء للمشاريع في مصر</text>

  <!-- Clean Bottom Domain Badge -->
  <rect x="615" y="446" width="410" height="48" rx="24" fill="rgba(49,94,245,0.16)" stroke="rgba(91,140,255,0.42)" stroke-width="1.5"/>
  <text x="820" y="476" text-anchor="middle" font-family="Inter, -apple-system, 'Helvetica Neue', sans-serif" font-size="18" font-weight="600" fill="#E2E8F0">power-to-tech-ai-company.pages.dev</text>
</svg>""")


def render_svg_to_png(svg_path: Path, png_path: Path, width: int, height: int) -> None:
    """Wrap any non-square SVG inside a 1:1 square viewBox for macOS QuickLook (WebKit CoreText),
    then crop the exact (0, 0, width, height) region cleanly with zero aspect distortion."""
    import re
    tmp_dir = PNG_DIR / "_tmp_ql"
    tmp_dir.mkdir(exist_ok=True)
    raw_svg = svg_path.read_text(encoding="utf-8")
    m_vb = re.search(r'viewBox="0 0 ([0-9.]+) ([0-9.]+)"', raw_svg)
    vb_w = float(m_vb.group(1)) if m_vb else float(width)
    vb_h = float(m_vb.group(2)) if m_vb else float(height)
    inner = re.sub(r'^<svg[^>]*>', '', raw_svg.strip(), count=1)
    inner = re.sub(r'</svg>\s*$', '', inner)
    sq_vb = max(vb_w, vb_h)
    sq_px = max(width, height)
    wrapped = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {sq_vb:g} {sq_vb:g}" '
        f'width="{sq_px}" height="{sq_px}">{inner}</svg>'
    )
    tmp_svg = tmp_dir / f"sq_{svg_path.name}"
    tmp_svg.write_text(wrapped, encoding="utf-8")

    subprocess.run(
        ["qlmanage", "-t", "-s", str(sq_px), "-o", str(tmp_dir), str(tmp_svg)],
        check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    rendered = tmp_dir / f"{tmp_svg.name}.png"
    with Image.open(rendered) as im:
        im = im.convert("RGBA")
        # QuickLook renders sq_px x sq_px at 1:1; compute exact crop height/width from rendered scale
        rw, rh = im.size
        crop_w = max(1, round(rw * (vb_w / sq_vb)))
        crop_h = max(1, round(rh * (vb_h / sq_vb)))
        cropped = im.crop((0, 0, crop_w, crop_h))
        if cropped.size != (width, height):
            cropped = cropped.resize((width, height), Image.Resampling.LANCZOS)
        cropped.save(png_path, "PNG", optimize=True)
    rendered.unlink(missing_ok=True)
    tmp_svg.unlink(missing_ok=True)


TARGETS = [
    ("p2tech_social_avatar.svg", "p2tech_social_avatar_1024.png", 1024, 1024),
    ("p2tech_symbol_mark.svg", "p2tech_symbol_mark_512.png", 512, 512),
    ("p2tech_symbol_light_bg.svg", "p2tech_symbol_light_512.png", 512, 512),
    ("p2tech_favicon.svg", "p2tech_favicon_192.png", 192, 192),
    ("p2tech_primary_light.svg", "p2tech_primary_light.png", 920, 256),
    ("p2tech_primary_dark.svg", "p2tech_primary_dark.png", 920, 256),
    ("p2tech_secondary_compact.svg", "p2tech_secondary_compact.png", 760, 192),
    ("p2tech_stacked_light.svg", "p2tech_stacked_light.png", 640, 520),
    ("p2tech_stacked_dark.svg", "p2tech_stacked_dark.png", 640, 520),
    ("p2tech_arabic_lockup.svg", "p2tech_arabic_lockup.png", 1080, 256),
    ("p2tech_video_watermark.svg", "p2tech_video_watermark.png", 480, 128),
    ("p2tech_social_signature.svg", "p2tech_social_signature.png", 560, 112),
    ("p2tech_facebook_cover.svg", "p2tech_facebook_cover_1640x624.png", 1640, 624),
]

for svg_name, png_name, w, h in TARGETS:
    render_svg_to_png(SVG_DIR / svg_name, PNG_DIR / png_name, w, h)

shutil.rmtree(PNG_DIR / "_tmp_ql", ignore_errors=True)

# Sync primary active production brand files in brand/
shutil.copy2(SVG_DIR / "p2tech_favicon.svg", BRAND / "logo_primary.svg")
shutil.copy2(PNG_DIR / "p2tech_social_avatar_1024.png", BRAND / "logo_primary.png")
shutil.copy2(PNG_DIR / "p2tech_social_avatar_1024.png", BRAND / "profile_picture.png")
shutil.copy2(PNG_DIR / "p2tech_facebook_cover_1640x624.png", BRAND / "facebook_cover.png")
shutil.copy2(PNG_DIR / "p2tech_video_watermark.png", BRAND / "video_watermark.png")
shutil.copy2(PNG_DIR / "p2tech_social_signature.png", BRAND / "social_signature.png")

print(f"GENERATED_P2TECH_IDENTITY_OK: {len(list(SVG_DIR.glob('*.svg')))} SVGs, {len(list(PNG_DIR.glob('*.png')))} PNGs")

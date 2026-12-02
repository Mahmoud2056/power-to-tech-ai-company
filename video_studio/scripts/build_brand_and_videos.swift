import AppKit
import AVFoundation
import CoreGraphics
import CoreImage
import CoreMedia
import CoreText
import Foundation

// Power To Tech — Native macOS Brand Kit & 1080x1920 Vertical Video Studio (EMP-010 Yara & EMP-011 Fares)
// Uses CoreText for 100% native Arabic RTL shaping + AVFoundation for H.264/AAC MP4 exports.

let baseDir = URL(fileURLWithPath: "/Users/mac/Desktop/flamingo_beta2_mobile_fresh/power_to_tech")
let artifactDir = URL(fileURLWithPath: "/Users/mac/.gemini/antigravity/brain/11633ad7-b6a6-495c-95b1-ec904c8eea2b")
let brandDir = baseDir.appendingPathComponent("brand")
let videoDir = baseDir.appendingPathComponent("video_studio")
let audioDir = videoDir.appendingPathComponent("audio")
let rendersDir = videoDir.appendingPathComponent("renders")
let thumbsDir = videoDir.appendingPathComponent("thumbnails")

let fm = FileManager.default
try? fm.createDirectory(at: brandDir, withIntermediateDirectories: true)
try? fm.createDirectory(at: rendersDir, withIntermediateDirectories: true)
try? fm.createDirectory(at: thumbsDir, withIntermediateDirectories: true)

func loadCGImage(_ url: URL) -> CGImage? {
    guard let src = CGImageSourceCreateWithURL(url as CFURL, nil) else { return nil }
    return CGImageSourceCreateImageAtIndex(src, 0, nil)
}

func savePNG(_ image: CGImage, to url: URL) {
    let rep = NSBitmapImageRep(cgImage: image)
    guard let data = rep.representation(using: .png, properties: [:]) else { return }
    try? data.write(to: url)
}

func color(_ hex: UInt32, alpha: CGFloat = 1.0) -> CGColor {
    let r = CGFloat((hex >> 16) & 0xFF) / 255.0
    let g = CGFloat((hex >> 8) & 0xFF) / 255.0
    let b = CGFloat(hex & 0xFF) / 255.0
    return CGColor(colorSpace: CGColorSpaceCreateDeviceRGB(), components: [r, g, b, alpha])!
}

func makeContext(width: Int, height: Int) -> CGContext {
    let cs = CGColorSpaceCreateDeviceRGB()
    let ctx = CGContext(
        data: nil,
        width: width,
        height: height,
        bitsPerComponent: 8,
        bytesPerRow: width * 4,
        space: cs,
        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
    )!
    ctx.interpolationQuality = .high
    return ctx
}

func drawArabicOrText(
    in ctx: CGContext,
    text: String,
    rect: CGRect,
    fontSize: CGFloat,
    bold: Bool = true,
    hexColor: UInt32 = 0xF8FAFC,
    alpha: CGFloat = 1.0,
    alignment: NSTextAlignment = .right,
    rtl: Bool = true
) {
    let fontName = bold ? "GeezaPro-Bold" : "GeezaPro"
    let font = NSFont(name: fontName, size: fontSize) ?? NSFont.systemFont(ofSize: fontSize, weight: bold ? .bold : .regular)
    let para = NSMutableParagraphStyle()
    para.alignment = alignment
    para.baseWritingDirection = rtl ? .rightToLeft : .leftToRight
    para.lineSpacing = fontSize * 0.22

    let nsColor = NSColor(cgColor: color(hexColor, alpha: alpha)) ?? NSColor.white
    let attrs: [NSAttributedString.Key: Any] = [
        .font: font,
        .foregroundColor: nsColor,
        .paragraphStyle: para,
    ]
    let attrStr = NSAttributedString(string: text, attributes: attrs)
    let framesetter = CTFramesetterCreateWithAttributedString(attrStr)
    let path = CGMutablePath()
    path.addRect(rect)
    let frame = CTFramesetterCreateFrame(framesetter, CFRange(location: 0, length: attrStr.length), path, nil)
    ctx.saveGState()
    CTFrameDraw(frame, ctx)
    ctx.restoreGState()
}

func fillRoundedRect(_ ctx: CGContext, rect: CGRect, radius: CGFloat, fill: CGColor, stroke: CGColor? = nil, lineWidth: CGFloat = 2) {
    let path = CGPath(roundedRect: rect, cornerWidth: radius, cornerHeight: radius, transform: nil)
    ctx.saveGState()
    ctx.addPath(path)
    ctx.setFillColor(fill)
    ctx.fillPath()
    if let stroke = stroke {
        ctx.addPath(path)
        ctx.setStrokeColor(stroke)
        ctx.setLineWidth(lineWidth)
        ctx.strokePath()
    }
    ctx.restoreGState()
}

func drawAspectFill(_ ctx: CGContext, image: CGImage, in rect: CGRect, alpha: CGFloat = 1.0) {
    let imgW = CGFloat(image.width)
    let imgH = CGFloat(image.height)
    let scale = max(rect.width / imgW, rect.height / imgH)
    let drawW = imgW * scale
    let drawH = imgH * scale
    let drawRect = CGRect(
        x: rect.midX - drawW / 2.0,
        y: rect.midY - drawH / 2.0,
        width: drawW,
        height: drawH
    )
    ctx.saveGState()
    ctx.clip(to: rect)
    ctx.setAlpha(alpha)
    ctx.draw(image, in: drawRect)
    ctx.restoreGState()
}

// ---------------------------------------------------------------------------
// 1. BUILD COMPLETE BRAND ASSET PACK
// ---------------------------------------------------------------------------
print("[YARA] Building Brand Identity Assets...")

let rawLogo = loadCGImage(artifactDir.appendingPathComponent("logo_mark_raw_1796227765461.jpg"))
let rawCoverBg = loadCGImage(artifactDir.appendingPathComponent("facebook_cover_bg_1796227779053.jpg"))

if let logo = rawLogo {
    // 1a. Primary Logo PNG (1024x1024)
    let ctxLogo = makeContext(width: 1024, height: 1024)
    drawAspectFill(ctxLogo, image: logo, in: CGRect(x: 0, y: 0, width: 1024, height: 1024))
    savePNG(ctxLogo.makeImage()!, to: brandDir.appendingPathComponent("logo_primary.png"))

    // 1b. Profile Picture PNG (1024x1024 with subtle circular safe ring)
    let ctxProf = makeContext(width: 1024, height: 1024)
    drawAspectFill(ctxProf, image: logo, in: CGRect(x: 0, y: 0, width: 1024, height: 1024))
    ctxProf.setStrokeColor(color(0x10B981, alpha: 0.45))
    ctxProf.setLineWidth(8)
    ctxProf.strokeEllipse(in: CGRect(x: 42, y: 42, width: 940, height: 940))
    drawArabicOrText(
        in: ctxProf,
        text: "POWER TO TECH",
        rect: CGRect(x: 112, y: 120, width: 800, height: 70),
        fontSize: 42,
        bold: true,
        hexColor: 0xE2E8F0,
        alignment: .center,
        rtl: false
    )
    savePNG(ctxProf.makeImage()!, to: brandDir.appendingPathComponent("profile_picture.png"))
}

// 1c. Facebook Cover (1640x624) with sharp Arabic & English Brand Copy
do {
    let W = 1640, H = 624
    let ctx = makeContext(width: W, height: H)
    ctx.setFillColor(color(0x090D1A))
    ctx.fill(CGRect(x: 0, y: 0, width: W, height: H))
    if let bg = rawCoverBg {
        drawAspectFill(ctx, image: bg, in: CGRect(x: 0, y: 0, width: W, height: H), alpha: 0.95)
    }
    // Subtle dark gradient scrim on left-center for high contrast
    let grad = CGGradient(
        colorsSpace: CGColorSpaceCreateDeviceRGB(),
        colors: [color(0x090D1A, alpha: 0.88), color(0x090D1A, alpha: 0.15)] as CFArray,
        locations: [0.0, 1.0]
    )!
    ctx.drawLinearGradient(grad, start: CGPoint(x: 0, y: 312), end: CGPoint(x: 1350, y: 312), options: [])

    // Badge pill
    fillRoundedRect(ctx, rect: CGRect(x: 92, y: 472, width: 410, height: 50), radius: 25, fill: color(0x2563EB, alpha: 0.25), stroke: color(0x38BDF8, alpha: 0.7), lineWidth: 1.5)
    drawArabicOrText(in: ctx, text: "POWER TO TECH  •  AI GROWTH PARTNER", rect: CGRect(x: 102, y: 468, width: 390, height: 42), fontSize: 18, bold: true, hexColor: 0x93C5FD, alignment: .center, rtl: false)

    // Main Arabic Tagline (RTL)
    drawArabicOrText(in: ctx, text: "ركز في شغلك وسيب\nالتسويق والمبيعات علينا.", rect: CGRect(x: 92, y: 230, width: 960, height: 220), fontSize: 64, bold: true, hexColor: 0xF8FAFC, alignment: .right, rtl: true)
    // Positioning subline
    drawArabicOrText(in: ctx, text: "شركة تسويق ومبيعات ذكية بتساعد مشروعك يكبر بأقل تكلفة", rect: CGRect(x: 92, y: 145, width: 960, height: 70), fontSize: 28, bold: false, hexColor: 0x10B981, alignment: .right, rtl: true)
    // English tagline + Egypt badge
    drawArabicOrText(in: ctx, text: "Your Intelligent Business Partner  |  Egypt & MENA", rect: CGRect(x: 92, y: 68, width: 960, height: 50), fontSize: 22, bold: false, hexColor: 0x94A3B8, alignment: .right, rtl: false)

    // Small brand mark on right
    if let logo = rawLogo {
        let logoRect = CGRect(x: 1260, y: 182, width: 260, height: 260)
        ctx.saveGState()
        let clip = CGPath(roundedRect: logoRect, cornerWidth: 52, cornerHeight: 52, transform: nil)
        ctx.addPath(clip)
        ctx.clip()
        ctx.draw(logo, in: logoRect)
        ctx.restoreGState()
        ctx.setStrokeColor(color(0x38BDF8, alpha: 0.45))
        ctx.setLineWidth(3)
        ctx.addPath(clip)
        ctx.strokePath()
    }
    savePNG(ctx.makeImage()!, to: brandDir.appendingPathComponent("facebook_cover.png"))
}

// 1d. Personalized Sample Social Cards (1080x1350) for Demos
func renderSampleCard(filename: String, badge: String, headline: String, subline: String, bullet1: String, bullet2: String, bullet3: String, accentHex: UInt32) {
    let W = 1080, H = 1350
    let ctx = makeContext(width: W, height: H)
    ctx.setFillColor(color(0x090D1A))
    ctx.fill(CGRect(x: 0, y: 0, width: W, height: H))
    if let bg = rawCoverBg {
        drawAspectFill(ctx, image: bg, in: CGRect(x: 0, y: 0, width: W, height: H), alpha: 0.45)
    }
    fillRoundedRect(ctx, rect: CGRect(x: 64, y: 64, width: 952, height: 1222), radius: 44, fill: color(0x0F172A, alpha: 0.85), stroke: color(accentHex, alpha: 0.65), lineWidth: 3)
    fillRoundedRect(ctx, rect: CGRect(x: 520, y: 1150, width: 430, height: 64), radius: 32, fill: color(accentHex, alpha: 0.22), stroke: color(accentHex, alpha: 0.8), lineWidth: 2)
    drawArabicOrText(in: ctx, text: badge, rect: CGRect(x: 530, y: 1146, width: 410, height: 54), fontSize: 26, bold: true, hexColor: 0xF8FAFC, alignment: .center, rtl: true)

    drawArabicOrText(in: ctx, text: headline, rect: CGRect(x: 110, y: 830, width: 850, height: 280), fontSize: 62, bold: true, hexColor: 0xF8FAFC, alignment: .right, rtl: true)
    drawArabicOrText(in: ctx, text: subline, rect: CGRect(x: 110, y: 690, width: 850, height: 120), fontSize: 32, bold: false, hexColor: 0xCBD5E1, alignment: .right, rtl: true)

    let bullets = [bullet1, bullet2, bullet3]
    for (idx, b) in bullets.enumerated() {
        let y = CGFloat(510 - idx * 125)
        fillRoundedRect(ctx, rect: CGRect(x: 110, y: y, width: 850, height: 100), radius: 22, fill: color(0x1E293B, alpha: 0.85), stroke: color(accentHex, alpha: 0.4), lineWidth: 1.5)
        drawArabicOrText(in: ctx, text: b, rect: CGRect(x: 135, y: y + 14, width: 800, height: 72), fontSize: 30, bold: true, hexColor: 0xE2E8F0, alignment: .right, rtl: true)
    }

    drawArabicOrText(in: ctx, text: "نموذج توضيحي مُعد بواسطة Power To Tech  •  مصر", rect: CGRect(x: 110, y: 110, width: 850, height: 55), fontSize: 24, bold: false, hexColor: 0x94A3B8, alignment: .center, rtl: true)
    savePNG(ctx.makeImage()!, to: brandDir.appendingPathComponent(filename))
}

renderSampleCard(
    filename: "sample_fashion_demo.png",
    badge: "نموذج لبراندات الملابس",
    headline: "خلي كل رسالة «بكام؟»\nتتحول لأوردر مؤكد!",
    subline: "تصميم عروض أسبوعية + رد ذكي باللهجة المصرية على المقاسات والأسعار والتوصيل.",
    bullet1: "✓  رد فوري 24/7 على استفسارات المقاسات والألوان",
    bullet2: "✓  12 إلى 20 بوست + ريلز شهرية بهوية البراند",
    bullet3: "✓  باقات واضحة تبدأ من 1,999 جنيه/شهر",
    accentHex: 0x2563EB
)
renderSampleCard(
    filename: "sample_restaurant_demo.png",
    badge: "نموذج للمطاعم والكافيهات",
    headline: "منيو رقمي سريع +\nطلبات مباشرة بدون عمولة",
    subline: "اعرض أطباقك بوضوح واستقبل طلبات الدليفري على واتساب وماسنجر بسهولة.",
    bullet1: "✓  منيو QR رقمي محدث بالأسعار خلال 48 ساعة",
    bullet2: "✓  رد تلقائي على مناطق التوصيل وساعات العمل",
    bullet3: "✓  يبدأ من 750 جنيه فقط (خدمة Express)",
    accentHex: 0x10B981
)
renderSampleCard(
    filename: "sample_agency_whitelabel.png",
    badge: "شراكة وكالات White-Label",
    headline: "وسّع خدمات وكالتك\nبالذكاء الاصطناعي فوراً",
    subline: "تنفيذ خلفي كامل تحت اسم وكالتك وبالتزام NDA وهامش ربح واضح.",
    bullet1: "✓  3 مساحات عملاء معزولة تماماً بهوية وكالتك",
    bullet2: "✓  تصاميم وريلز وأتمتة رسائل بأسعار جملة",
    bullet3: "✓  بدون تعيينات جديدة أو تكاليف برمجية ثابتة",
    accentHex: 0x06B6D4
)

print("[YARA] Brand assets saved to \(brandDir.path)")

// ---------------------------------------------------------------------------
// 2. EGYPTIAN AI VIDEO STUDIO — RENDER 4 PLAYABLE 1080x1920 MP4 VIDEOS (EMP-011 FARES)
// ---------------------------------------------------------------------------
struct VideoScene {
    let startFrac: Double
    let endFrac: Double
    let tag: String
    let headline: String
    let subtitle: String
    let accent: UInt32
    let metricText: String
}

let scenes: [VideoScene] = [
    VideoScene(
        startFrac: 0.00, endFrac: 0.21,
        tag: "مشكلة كل صاحب مشروع",
        headline: "عندك محل أو مشروع\nومش لاحق ترد على العملاء؟",
        subtitle: "عندك محل أو مشروع، ومش لاحق ترد على العملاء وتعمل بوستات وتسوق لشغلك؟",
        accent: 0xF59E0B,
        metricText: "ضغط الرسايل + تأخير الرد = عملاء بتضيع"
    ),
    VideoScene(
        startFrac: 0.21, endFrac: 0.39,
        tag: "الحل الذكي في مصر",
        headline: "تخيل فريق تسويق ومبيعات\nشغال معاك طول اليوم",
        subtitle: "طب تخيل لو عندك فريق تسويق ومبيعات ذكي، شغال معاك طول اليوم.",
        accent: 0x2563EB,
        metricText: "فريق ذكي متكامل بتكلفة مناسبة لمشروعك"
    ),
    VideoScene(
        startFrac: 0.39, endFrac: 0.62,
        tag: "اللي بنقدمه فعلياً",
        headline: "محتوى • تصاميم\nردود ذكية • تنظيم طلبات",
        subtitle: "بيساعدك تجهز محتوى صفحتك، وتصمم عروضك، وترد على استفسارات عملائك، وتنظم طلباتك.",
        accent: 0x10B981,
        metricText: "باقات تبدأ من 999 ج/شهر • Power Growth 1,999 ج"
    ),
    VideoScene(
        startFrac: 0.62, endFrac: 0.82,
        tag: "POWER TO TECH",
        headline: "ده اللي بنطوره في\nPower To Tech",
        subtitle: "ده اللي بنطوره في باور تو تيك. حلول ذكاء اصطناعي معمولة علشان تناسب طبيعة شغلك.",
        accent: 0x06B6D4,
        metricText: "ملابس • مطاعم • تجميل • متاجر • وكالات"
    ),
    VideoScene(
        startFrac: 0.82, endFrac: 1.00,
        tag: "ابدأ بنموذج مجاني",
        headline: "ابعتلنا رسالة دلوقتي\nواعرف إزاي مشروعك يكبر",
        subtitle: "ابعتلنا رسالة واعرف إزاي ممكن نساعد مشروعك يكبر.",
        accent: 0x10B981,
        metricText: "ركز في شغلك وسيب التسويق والمبيعات علينا"
    ),
]

func drawVideoFrame(
    into buffer: CVPixelBuffer,
    width: Int,
    height: Int,
    t: Double,
    duration: Double,
    includeSubtitles: Bool
) {
    CVPixelBufferLockBaseAddress(buffer, [])
    defer { CVPixelBufferUnlockBaseAddress(buffer, []) }

    let cs = CGColorSpaceCreateDeviceRGB()
    guard let ctx = CGContext(
        data: CVPixelBufferGetBaseAddress(buffer),
        width: width,
        height: height,
        bitsPerComponent: 8,
        bytesPerRow: CVPixelBufferGetBytesPerRow(buffer),
        space: cs,
        bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue
    ) else { return }

    let frac = min(0.999, max(0.0, t / max(0.1, duration)))
    let scene = scenes.first(where: { frac >= $0.startFrac && frac <= $0.endFrac }) ?? scenes.last!
    let sceneDur = max(0.01, scene.endFrac - scene.startFrac)
    let localP = min(1.0, max(0.0, (frac - scene.startFrac) / sceneDur))
    let easeIn = min(1.0, localP * 5.0) // quick smooth fade/slide in over first 20% of scene

    // Background obsidian canvas
    ctx.setFillColor(color(0x090D1A))
    ctx.fill(CGRect(x: 0, y: 0, width: width, height: height))

    if let bg = rawCoverBg {
        // Subtle slow pan/zoom motion
        let zoom = 1.04 + 0.06 * sin(frac * Double.pi)
        let drawW = CGFloat(width) * CGFloat(zoom)
        let drawH = CGFloat(height) * CGFloat(zoom)
        let panX = CGFloat(sin(frac * 2.0) * 28.0)
        drawAspectFill(ctx, image: bg, in: CGRect(x: (CGFloat(width) - drawW) / 2.0 + panX, y: (CGFloat(height) - drawH) / 2.0, width: drawW, height: drawH), alpha: 0.42)
    }

    // Dynamic glowing radial ambient orb that shifts smoothly
    let orbY = CGFloat(1150.0 + 180.0 * sin(t * 0.9))
    let orbGrad = CGGradient(
        colorsSpace: cs,
        colors: [color(scene.accent, alpha: 0.28), color(scene.accent, alpha: 0.0)] as CFArray,
        locations: [0.0, 1.0]
    )!
    ctx.drawRadialGradient(
        orbGrad,
        startCenter: CGPoint(x: 540, y: orbY), startRadius: 20,
        endCenter: CGPoint(x: 540, y: orbY), endRadius: 520,
        options: []
    )

    // Top brand header bar
    if let logo = rawLogo {
        let lr = CGRect(x: 860, y: 1710, width: 130, height: 130)
        ctx.saveGState()
        let clip = CGPath(roundedRect: lr, cornerWidth: 28, cornerHeight: 28, transform: nil)
        ctx.addPath(clip)
        ctx.clip()
        ctx.draw(logo, in: lr)
        ctx.restoreGState()
    }
    drawArabicOrText(in: ctx, text: "POWER TO TECH", rect: CGRect(x: 90, y: 1765, width: 740, height: 56), fontSize: 38, bold: true, hexColor: 0xF8FAFC, alignment: .right, rtl: false)
    drawArabicOrText(in: ctx, text: "Your Intelligent Business Partner", rect: CGRect(x: 90, y: 1718, width: 740, height: 42), fontSize: 22, bold: false, hexColor: 0x94A3B8, alignment: .right, rtl: false)

    // Top playback progress bar
    fillRoundedRect(ctx, rect: CGRect(x: 90, y: 1658, width: 900, height: 10), radius: 5, fill: color(0x1E293B))
    fillRoundedRect(ctx, rect: CGRect(x: 90, y: 1658, width: max(18, 900 * CGFloat(frac)), height: 10), radius: 5, fill: color(scene.accent))

    // Kinetic main card with subtle vertical slide-in
    let slideOffset = CGFloat((1.0 - easeIn) * 34.0)
    let cardRect = CGRect(x: 72, y: 690 - slideOffset, width: 936, height: 850)
    fillRoundedRect(ctx, rect: cardRect, radius: 46, fill: color(0x0F172A, alpha: 0.86 * CGFloat(easeIn)), stroke: color(scene.accent, alpha: 0.65 * CGFloat(easeIn)), lineWidth: 3)

    // Scene pill tag
    fillRoundedRect(ctx, rect: CGRect(x: 540, y: 1415 - slideOffset, width: 410, height: 68), radius: 34, fill: color(scene.accent, alpha: 0.24), stroke: color(scene.accent, alpha: 0.85), lineWidth: 2)
    drawArabicOrText(in: ctx, text: scene.tag, rect: CGRect(x: 550, y: 1410 - slideOffset, width: 390, height: 58), fontSize: 28, bold: true, hexColor: 0xF8FAFC, alpha: CGFloat(easeIn), alignment: .center, rtl: true)

    // Main bold headline
    drawArabicOrText(in: ctx, text: scene.headline, rect: CGRect(x: 115, y: 980 - slideOffset, width: 840, height: 390), fontSize: 66, bold: true, hexColor: 0xF8FAFC, alpha: CGFloat(easeIn), alignment: .right, rtl: true)

    // Metric / Value pill inside card
    fillRoundedRect(ctx, rect: CGRect(x: 115, y: 760 - slideOffset, width: 840, height: 120), radius: 26, fill: color(0x1E293B, alpha: 0.92), stroke: color(scene.accent, alpha: 0.5), lineWidth: 2)
    drawArabicOrText(in: ctx, text: scene.metricText, rect: CGRect(x: 135, y: 775 - slideOffset, width: 800, height: 82), fontSize: 32, bold: true, hexColor: 0x38BDF8, alpha: CGFloat(easeIn), alignment: .center, rtl: true)

    // Animated subtle audio waveform bars (visual polish)
    let barCount = 18
    for i in 0..<barCount {
        let wave = 0.3 + 0.7 * abs(sin(t * 5.2 + Double(i) * 0.55))
        let bh = CGFloat(18.0 + 44.0 * wave)
        let bx = CGFloat(140 + i * 46)
        fillRoundedRect(ctx, rect: CGRect(x: bx, y: 570 - bh / 2.0, width: 16, height: bh), radius: 8, fill: color(scene.accent, alpha: 0.75))
    }

    // Bottom Arabic subtitles box (only on subtitled cuts!)
    if includeSubtitles {
        fillRoundedRect(ctx, rect: CGRect(x: 68, y: 205, width: 944, height: 275), radius: 32, fill: color(0x020617, alpha: 0.88), stroke: color(0x334155, alpha: 0.9), lineWidth: 2)
        drawArabicOrText(in: ctx, text: scene.subtitle, rect: CGRect(x: 98, y: 225, width: 884, height: 230), fontSize: 40, bold: true, hexColor: 0xF8FAFC, alignment: .center, rtl: true)
    }

    // Footer CTA strip
    drawArabicOrText(in: ctx, text: "Power To Tech  •  fb.com/100071362991372", rect: CGRect(x: 90, y: 88, width: 900, height: 55), fontSize: 26, bold: false, hexColor: 0x94A3B8, alignment: .center, rtl: false)
}

func renderVideoVariant(wavURL: URL, outURL: URL, includeSubtitles: Bool, saveThumbnailAt: URL? = nil) throws {
    let width = 1080
    let height = 1920
    let fps: Int32 = 24

    let audioAsset = AVURLAsset(url: wavURL)
    let audioDur = CMTimeGetSeconds(audioAsset.duration)
    // Target 30-35s crisp commercial length (add 3s visual outro pad after voiceover finishes)
    let totalDuration = max(30.0, min(35.0, audioDur + 3.0))
    let totalFrames = Int(totalDuration * Double(fps))

    let tempVideoURL = rendersDir.appendingPathComponent("tmp_\(UUID().uuidString).mp4")
    try? fm.removeItem(at: tempVideoURL)
    try? fm.removeItem(at: outURL)

    let writer = try AVAssetWriter(outputURL: tempVideoURL, fileType: .mp4)
    let videoSettings: [String: Any] = [
        AVVideoCodecKey: AVVideoCodecType.h264,
        AVVideoWidthKey: width,
        AVVideoHeightKey: height,
        AVVideoCompressionPropertiesKey: [
            AVVideoAverageBitRateKey: 3_500_000,
            AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
        ],
    ]
    let input = AVAssetWriterInput(mediaType: .video, outputSettings: videoSettings)
    input.expectsMediaDataInRealTime = false

    let attrs: [String: Any] = [
        kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
        kCVPixelBufferWidthKey as String: width,
        kCVPixelBufferHeightKey as String: height,
    ]
    let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: attrs)
    writer.add(input)
    writer.startWriting()
    writer.startSession(atSourceTime: .zero)

    var savedThumb = false
    for frameIdx in 0..<totalFrames {
        while !input.isReadyForMoreMediaData {
            Thread.sleep(forTimeInterval: 0.002)
        }
        var pbOut: CVPixelBuffer?
        CVPixelBufferPoolCreatePixelBuffer(nil, adaptor.pixelBufferPool!, &pbOut)
        guard let pb = pbOut else { continue }
        let t = Double(frameIdx) / Double(fps)
        drawVideoFrame(into: pb, width: width, height: height, t: t, duration: totalDuration, includeSubtitles: includeSubtitles)

        if let thumbURL = saveThumbnailAt, !savedThumb, frameIdx == Int(totalDuration * 0.45 * Double(fps)) {
            let ci = CIImage(cvPixelBuffer: pb)
            let ciCtx = CIContext()
            if let cg = ciCtx.createCGImage(ci, from: CGRect(x: 0, y: 0, width: width, height: height)) {
                savePNG(cg, to: thumbURL)
                savedThumb = true
            }
        }

        let pts = CMTime(value: CMTimeValue(frameIdx), timescale: fps)
        adaptor.append(pb, withPresentationTime: pts)
    }

    input.markAsFinished()
    let finishSem = DispatchSemaphore(value: 0)
    writer.finishWriting { finishSem.signal() }
    finishSem.wait()

    // Mux H.264 video + real Egyptian Arabic WAV voiceover -> final H.264/AAC MP4
    let comp = AVMutableComposition()
    let videoAsset = AVURLAsset(url: tempVideoURL)
    guard let srcVideoTrack = videoAsset.tracks(withMediaType: .video).first,
          let dstVideoTrack = comp.addMutableTrack(withMediaType: .video, preferredTrackID: kCMPersistentTrackID_Invalid) else {
        throw NSError(domain: "VideoStudio", code: 1, userInfo: [NSLocalizedDescriptionKey: "Failed to read rendered video track"])
    }
    try dstVideoTrack.insertTimeRange(CMTimeRange(start: .zero, duration: videoAsset.duration), of: srcVideoTrack, at: .zero)

    if let srcAudioTrack = audioAsset.tracks(withMediaType: .audio).first,
       let dstAudioTrack = comp.addMutableTrack(withMediaType: .audio, preferredTrackID: kCMPersistentTrackID_Invalid) {
        let insertStart = CMTime(seconds: 0.6, preferredTimescale: 600)
        try dstAudioTrack.insertTimeRange(CMTimeRange(start: .zero, duration: audioAsset.duration), of: srcAudioTrack, at: insertStart)
    }

    guard let exporter = AVAssetExportSession(asset: comp, presetName: AVAssetExportPresetHighestQuality) else {
        throw NSError(domain: "VideoStudio", code: 2, userInfo: [NSLocalizedDescriptionKey: "Export session unavailable"])
    }
    exporter.outputURL = outURL
    exporter.outputFileType = .mp4
    exporter.shouldOptimizeForNetworkUse = true

    let expSem = DispatchSemaphore(value: 0)
    exporter.exportAsynchronously { expSem.signal() }
    expSem.wait()

    try? fm.removeItem(at: tempVideoURL)
    if exporter.status != .completed {
        throw exporter.error ?? NSError(domain: "VideoStudio", code: 3, userInfo: [NSLocalizedDescriptionKey: "Export failed"])
    }
    print("[FARES] Exported playable MP4: \(outURL.lastPathComponent) (\(String(format: "%.1f", totalDuration))s, audio=\(String(format: "%.1f", audioDur))s)")
}

let maleWav = audioDir.appendingPathComponent("launch_promo_male.wav")
let femaleWav = audioDir.appendingPathComponent("launch_promo_female.wav")

do {
    try renderVideoVariant(
        wavURL: maleWav,
        outURL: rendersDir.appendingPathComponent("power_to_tech_promo_male_subtitled.mp4"),
        includeSubtitles: true,
        saveThumbnailAt: thumbsDir.appendingPathComponent("promo_thumbnail.png")
    )
    try renderVideoVariant(
        wavURL: maleWav,
        outURL: rendersDir.appendingPathComponent("power_to_tech_promo_male_clean.mp4"),
        includeSubtitles: false
    )
    try renderVideoVariant(
        wavURL: femaleWav,
        outURL: rendersDir.appendingPathComponent("power_to_tech_promo_female_subtitled.mp4"),
        includeSubtitles: true
    )
    try renderVideoVariant(
        wavURL: femaleWav,
        outURL: rendersDir.appendingPathComponent("power_to_tech_promo_female_clean.mp4"),
        includeSubtitles: false
    )
    print("[FARES] ALL 4 VERTICAL 1080x1920 MP4 VIDEOS & THUMBNAIL RENDERED SUCCESSFULLY!")
} catch {
    fputs("[ERROR] \(error)\n", stderr)
    exit(1)
}

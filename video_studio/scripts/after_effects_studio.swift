import AppKit
import AVFoundation
import CoreGraphics
import CoreImage
import CoreMedia
import CoreText
import Foundation

// ============================================================================
// POWER TO TECH — AFTER EFFECTS-GRADE 30FPS COMMERCIAL DIRECTOR ENGINE (v2.0)
// EMP-011 Fares (Video Director) & EMP-010 Yara (Motion Design)
// Features: Full-bleed editorial photography, 2.5D Ken Burns + handheld feel,
// spring overshoot physics, whip-pan motion blur + anamorphic light leaks,
// realistic iOS/Meta notifications, live animated iPhone 16 Pro chat mockup,
// masked kinetic Arabic RTL typography, 35mm organic grain, SRT-synced Reels captions.
// ============================================================================

struct SubtitleCue {
    let start: Double
    let end: Double
    let text: String
}

struct TimelineConfig {
    let name: String
    let audioURL: URL
    let srtURL: URL
    let outSubtitled: URL
    let outClean: URL
    let thumbURL: URL?
    let tScene2: Double
    let tScene3: Double
    let tScene4: Double
    let tScene5: Double
    let popTimes: [Double]
    let chimeTime: Double
}

let fm = FileManager.default
let baseDir = URL(fileURLWithPath: "/Users/mac/Desktop/flamingo_beta2_mobile_fresh/power_to_tech")
let brandDir = baseDir.appendingPathComponent("brand")
let videoDir = baseDir.appendingPathComponent("video_studio")
let audioDir = videoDir.appendingPathComponent("audio")
let srtDir = videoDir.appendingPathComponent("transcripts")
let rendersDir = videoDir.appendingPathComponent("renders")
let thumbsDir = videoDir.appendingPathComponent("thumbnails")
let brollDir = videoDir.appendingPathComponent("broll")

// CLI arguments for editorial plate paths
var platePaths: [String: String] = [:]
let args = CommandLine.arguments
var idx = 1
while idx + 1 < args.count {
    if args[idx].hasPrefix("--") {
        platePaths[String(args[idx].dropFirst(2))] = args[idx + 1]
        idx += 2
    } else {
        idx += 1
    }
}

func loadImage(_ path: String?) -> CGImage? {
    guard let p = path, !p.isEmpty else { return nil }
    let url = URL(fileURLWithPath: p)
    guard let src = CGImageSourceCreateWithURL(url as CFURL, nil) else { return nil }
    return CGImageSourceCreateImageAtIndex(src, 0, nil)
}

func savePNG(_ image: CGImage, to url: URL) {
    let rep = NSBitmapImageRep(cgImage: image)
    guard let data = rep.representation(using: .png, properties: [:]) else { return }
    try? data.write(to: url)
}

func parseSRT(_ url: URL, offset: Double = 0.45) -> [SubtitleCue] {
    guard let content = try? String(contentsOf: url, encoding: .utf8) else { return [] }
    var cues: [SubtitleCue] = []
    let blocks = content.components(separatedBy: "\n\n")
    func parseTime(_ s: String) -> Double {
        let clean = s.trimmingCharacters(in: .whitespacesAndNewlines).replacingOccurrences(of: ",", with: ".")
        let parts = clean.split(separator: ":")
        guard parts.count == 3 else { return 0 }
        return (Double(parts[0]) ?? 0) * 3600 + (Double(parts[1]) ?? 0) * 60 + (Double(parts[2]) ?? 0)
    }
    for block in blocks {
        let lines = block.split(separator: "\n").map { String($0).trimmingCharacters(in: .whitespacesAndNewlines) }
        guard lines.count >= 3 else { continue }
        let times = lines[1].components(separatedBy: "-->")
        guard times.count == 2 else { continue }
        let st = parseTime(times[0]) + offset
        let en = parseTime(times[1]) + offset
        var text = lines[2...].joined(separator: " ")
        text = text.replacingOccurrences(of: "Speaker 1:", with: "").trimmingCharacters(in: .whitespaces)
        // Clean Arabic copyediting polish for agency-grade Reels subtitles
        text = text.replacingOccurrences(of: "باور تو تيك", with: "Power To Tech")
        text = text.replacingOccurrences(of: "ابعت لنا رساله", with: "ابعتلنا رسالة")
        text = text.replacingOccurrences(of: "و تعمل", with: "وتعمل")
        text = text.replacingOccurrences(of: "او ", with: "أو ")
        text = text.replacingOccurrences(of: "ازاي", with: "إزاي")
        text = text.replacingOccurrences(of: "معموله", with: "معمولة")
        text = text.replacingOccurrences(of: "طبيعه", with: "طبيعة")
        text = text.replacingOccurrences(of: "؟ طب", with: "؟")
        if !text.isEmpty {
            cues.append(SubtitleCue(start: st, end: en, text: text))
        }
    }
    return cues
}

// ---------- AFTER EFFECTS EASING & PHYSICS ----------
func clamp01(_ x: Double) -> Double { min(1.0, max(0.0, x)) }

func easeOutExpo(_ t: Double) -> Double {
    let x = clamp01(t)
    return x >= 1.0 ? 1.0 : 1.0 - pow(2.0, -10.0 * x)
}

func easeOutCubic(_ t: Double) -> Double {
    let x = 1.0 - clamp01(t)
    return 1.0 - x * x * x
}

func easeInOutCubic(_ t: Double) -> Double {
    let x = clamp01(t)
    return x < 0.5 ? 4 * x * x * x : 1 - pow(-2 * x + 2, 3) / 2
}

func springOvershoot(_ t: Double, damping: Double = 6.5, freq: Double = 14.0) -> Double {
    if t <= 0 { return 0 }
    if t >= 1.2 { return 1 }
    return 1.0 - exp(-damping * t) * cos(freq * t)
}

// ---------- DRAWING HELPERS ----------
let deviceRGB = CGColorSpaceCreateDeviceRGB()

func rgba(_ hex: UInt32, _ alpha: CGFloat = 1.0) -> CGColor {
    let r = CGFloat((hex >> 16) & 0xFF) / 255.0
    let g = CGFloat((hex >> 8) & 0xFF) / 255.0
    let b = CGFloat(hex & 0xFF) / 255.0
    return CGColor(colorSpace: deviceRGB, components: [r, g, b, alpha])!
}

func fillRounded(_ ctx: CGContext, _ rect: CGRect, radius: CGFloat, fill: CGColor, stroke: CGColor? = nil, lw: CGFloat = 1.5, shadowAlpha: CGFloat = 0.0, shadowBlur: CGFloat = 24.0) {
    let path = CGPath(roundedRect: rect, cornerWidth: radius, cornerHeight: radius, transform: nil)
    ctx.saveGState()
    if shadowAlpha > 0 {
        ctx.setShadow(offset: CGSize(width: 0, height: -10), blur: shadowBlur, color: rgba(0x000000, shadowAlpha))
    }
    ctx.addPath(path)
    ctx.setFillColor(fill)
    ctx.fillPath()
    ctx.restoreGState()

    if let st = stroke {
        ctx.saveGState()
        ctx.addPath(path)
        ctx.setStrokeColor(st)
        ctx.setLineWidth(lw)
        ctx.strokePath()
        ctx.restoreGState()
    }
}

func drawText(
    _ ctx: CGContext,
    _ text: String,
    rect: CGRect,
    size: CGFloat,
    bold: Bool = true,
    hex: UInt32 = 0xFFFFFF,
    alpha: CGFloat = 1.0,
    align: NSTextAlignment = .right,
    rtl: Bool = true,
    shadowBlur: CGFloat = 0,
    shadowAlpha: CGFloat = 0.75,
    lineSpacing: CGFloat? = nil
) {
    let fontName = bold ? "GeezaPro-Bold" : "GeezaPro"
    let font = NSFont(name: fontName, size: size) ?? NSFont.systemFont(ofSize: size, weight: bold ? .bold : .regular)
    let para = NSMutableParagraphStyle()
    para.alignment = align
    para.baseWritingDirection = rtl ? .rightToLeft : .leftToRight
    para.lineSpacing = lineSpacing ?? (size * 0.16)

    let nsCol = NSColor(cgColor: rgba(hex, alpha)) ?? NSColor.white
    var attrs: [NSAttributedString.Key: Any] = [
        .font: font,
        .foregroundColor: nsCol,
        .paragraphStyle: para,
    ]
    if shadowBlur > 0 {
        let sh = NSShadow()
        sh.shadowColor = NSColor(white: 0, alpha: shadowAlpha * alpha)
        sh.shadowBlurRadius = shadowBlur
        sh.shadowOffset = NSSize(width: 0, height: -3)
        attrs[.shadow] = sh
    }
    let attr = NSAttributedString(string: text, attributes: attrs)
    let fs = CTFramesetterCreateWithAttributedString(attr)
    let path = CGMutablePath()
    path.addRect(rect)
    let frame = CTFramesetterCreateFrame(fs, CFRange(location: 0, length: attr.length), path, nil)
    ctx.saveGState()
    CTFrameDraw(frame, ctx)
    ctx.restoreGState()
}

func drawPlateKenBurns(
    _ ctx: CGContext,
    image: CGImage?,
    width: CGFloat,
    height: CGFloat,
    zoom: CGFloat,
    panX: CGFloat,
    panY: CGFloat,
    alpha: CGFloat = 1.0,
    darkTint: CGFloat = 0.25
) {
    ctx.setFillColor(rgba(0x070B14))
    ctx.fill(CGRect(x: 0, y: 0, width: width, height: height))
    if let img = image {
        let iw = CGFloat(img.width), ih = CGFloat(img.height)
        let baseScale = max(width / iw, height / ih) * zoom
        let dw = iw * baseScale, dh = ih * baseScale
        let rect = CGRect(x: (width - dw) / 2.0 + panX, y: (height - dh) / 2.0 + panY, width: dw, height: dh)
        ctx.saveGState()
        ctx.setAlpha(alpha)
        ctx.interpolationQuality = .high
        ctx.draw(img, in: rect)
        ctx.restoreGState()
    }
    // Editorial cinematic dark vignette (top + bottom contrast gradient for sharp typography)
    let scrimTop = CGGradient(
        colorsSpace: deviceRGB,
        colors: [rgba(0x050811, 0.72), rgba(0x050811, darkTint), rgba(0x050811, 0.85)] as CFArray,
        locations: [0.0, 0.48, 1.0]
    )!
    ctx.drawLinearGradient(scrimTop, start: CGPoint(x: 0, y: height), end: CGPoint(x: 0, y: 0), options: [])
}

func drawGlossSweep(_ ctx: CGContext, rect: CGRect, radius: CGFloat, phase: Double, alpha: CGFloat = 0.30) {
    let p = phase.truncatingRemainder(dividingBy: 1.0)
    let sweepX = rect.minX - rect.width * 0.6 + CGFloat(p) * rect.width * 2.2
    ctx.saveGState()
    let clip = CGPath(roundedRect: rect, cornerWidth: radius, cornerHeight: radius, transform: nil)
    ctx.addPath(clip)
    ctx.clip()
    let grad = CGGradient(
        colorsSpace: deviceRGB,
        colors: [rgba(0xFFFFFF, 0.0), rgba(0xFFFFFF, alpha), rgba(0xFFFFFF, 0.0)] as CFArray,
        locations: [0.0, 0.5, 1.0]
    )!
    ctx.drawLinearGradient(
        grad,
        start: CGPoint(x: sweepX - 110, y: rect.minY),
        end: CGPoint(x: sweepX + 110, y: rect.maxY),
        options: []
    )
    ctx.restoreGState()
}

// Pre-bake subtle 35mm organic luminance grain tile (256x256)
func createFilmGrainTile() -> CGImage {
    let sz = 256
    var pixels = [UInt8](repeating: 0, count: sz * sz * 4)
    var seed: UInt64 = 0x9E3779B97F4A7C15
    for i in 0..<(sz * sz) {
        seed = seed &* 6364136223846793005 &+ 1442695040888963407
        let v = UInt8((seed >> 56) & 0xFF)
        pixels[i * 4 + 0] = v
        pixels[i * 4 + 1] = v
        pixels[i * 4 + 2] = v
        pixels[i * 4 + 3] = 16 // very subtle ~6% grain alpha
    }
    let prov = CGDataProvider(data: Data(pixels) as CFData)!
    return CGImage(
        width: sz, height: sz, bitsPerComponent: 8, bitsPerPixel: 32,
        bytesPerRow: sz * 4, space: deviceRGB,
        bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.last.rawValue),
        provider: prov, decode: nil, shouldInterpolate: false, intent: .defaultIntent
    )!
}

// Load visual assets
let scene1Plate = loadImage(platePaths["scene1"])
let scene2Plate = loadImage(platePaths["scene2"]) ?? scene1Plate
let scene3Plate = loadImage(platePaths["scene3"]) ?? scene2Plate
let archPlate = loadImage(platePaths["arch"])
let logoImg = loadImage(brandDir.appendingPathComponent("logo_primary.png").path)
let fashionCardImg = loadImage(brandDir.appendingPathComponent("sample_fashion_demo.png").path)
let restCardImg = loadImage(brandDir.appendingPathComponent("sample_restaurant_demo.png").path)
let agencyCardImg = loadImage(brandDir.appendingPathComponent("sample_agency_whitelabel.png").path)
let grainTile = createFilmGrainTile()

// ---------- SCENE RENDERERS ----------

func drawScene1(_ ctx: CGContext, W: CGFloat, H: CGFloat, t: Double, cfg: TimelineConfig) {
    let dur = max(1.0, cfg.tScene2)
    let p = clamp01(t / dur)
    // Subtle handheld documentary camera push-in + micro-breathing
    let zoom = 1.02 + 0.11 * CGFloat(easeInOutCubic(p))
    let shakeX = CGFloat(sin(t * 2.4) * 5.0 + cos(t * 5.1) * 2.2)
    let shakeY = CGFloat(cos(t * 1.9) * 4.0)
    drawPlateKenBurns(ctx, image: scene1Plate, width: W, height: H, zoom: zoom, panX: shakeX, panY: shakeY, darkTint: 0.18)

    // Subtle red ambient urgency pulse on upper corners as notifications pile up
    let stressAlpha = CGFloat(0.06 + 0.08 * p * abs(sin(t * 3.5)))
    let stressGrad = CGGradient(colorsSpace: deviceRGB, colors: [rgba(0xEF4444, stressAlpha), rgba(0xEF4444, 0.0)] as CFArray, locations: [0, 1])!
    ctx.drawRadialGradient(stressGrad, startCenter: CGPoint(x: W * 0.5, y: H * 0.92), startRadius: 0, endCenter: CGPoint(x: W * 0.5, y: H * 0.92), endRadius: 650, options: [])

    // Live unread counter pill (top-right, clear of actor's face)
    let unreadCount = Int(min(99, 8 + p * 95))
    let pillScale = CGFloat(springOvershoot(t - 0.35))
    if pillScale > 0.01 {
        let pw: CGFloat = 330, ph: CGFloat = 60
        let pr = CGRect(x: W - pw - 56, y: H - 140, width: pw, height: ph)
        ctx.saveGState()
        ctx.translateBy(x: pr.midX, y: pr.midY)
        ctx.scaleBy(x: pillScale, y: pillScale)
        ctx.translateBy(x: -pr.midX, y: -pr.midY)
        fillRounded(ctx, pr, radius: 30, fill: rgba(0x7F1D1D, 0.88), stroke: rgba(0xF87171, 0.85), lw: 2, shadowAlpha: 0.55)
        ctx.setFillColor(rgba(0xEF4444, CGFloat(0.65 + 0.35 * sin(t * 8.0))))
        ctx.fillEllipse(in: CGRect(x: pr.maxX - 38, y: pr.midY - 9, width: 18, height: 18))
        let countLabel = unreadCount >= 99 ? "99+ رسالة بدون رد" : "\(unreadCount) رسالة بدون رد"
        drawText(ctx, countLabel, rect: CGRect(x: pr.minX + 14, y: pr.minY + 10, width: pw - 66, height: 40), size: 25, bold: true, hex: 0xFEE2E2, align: .right)
        ctx.restoreGState()
    }

    // 4 Realistic iOS/Meta Notification Banners framed strictly in upper headroom & lower counter
    // so the actor's face, eyes, and stressed expression stay 100% unobstructed!
    let notifications: [(app: String, msg: String, badgeHex: UInt32, badgeChar: String, y: CGFloat, tilt: CGFloat, fromRight: Bool)] = [
        ("واتساب • عميل جديد", "بكام الهودي الأوفر سايز لو سمحت؟", 0x22C55E, "W", 1645, -1.4, true),
        ("ماسنجر • سارة محمد", "المقاس L متاح ولا خلص؟", 0x3B82F6, "M", 1515, 1.2, false),
        ("إنستجرام • @karim.alex", "التوصيل لإسكندرية بكام وإمتى؟", 0xEC4899, "IG", 1385, -1.1, true),
        ("تنبيه المبيعات • عاجل", "بعتلكوا من ساعتين محدش بيرد ليه؟!", 0xEF4444, "!", 470, 1.4, false),
    ]

    for (i, notif) in notifications.enumerated() {
        let popT = i < cfg.popTimes.count ? cfg.popTimes[i] : (0.9 + Double(i) * 1.05)
        let localT = t - popT
        if localT <= 0 { continue }
        let sp = CGFloat(springOvershoot(localT * 1.45, damping: 6.2, freq: 13.5))
        let alpha = CGFloat(clamp01(localT * 6.0))
        let cardW: CGFloat = 860, cardH: CGFloat = 112
        let targetX: CGFloat = notif.fromRight ? (W - cardW - 60) : 60
        let startOffset: CGFloat = notif.fromRight ? 360 : -360
        let x = targetX + startOffset * (1.0 - sp)
        let rect = CGRect(x: x, y: notif.y, width: cardW, height: cardH)

        ctx.saveGState()
        ctx.setAlpha(alpha)
        ctx.translateBy(x: rect.midX, y: rect.midY)
        ctx.rotate(by: notif.tilt * .pi / 180.0 * (0.65 + 0.35 * sp))
        let sc = 0.86 + 0.14 * sp
        ctx.scaleBy(x: sc, y: sc)
        ctx.translateBy(x: -rect.midX, y: -rect.midY)

        let isUrgent = (i == 3)
        fillRounded(
            ctx, rect, radius: 28,
            fill: rgba(isUrgent ? 0x2B0C12 : 0x0F172A, 0.88),
            stroke: rgba(notif.badgeHex, isUrgent ? 0.90 : 0.65),
            lw: 2.0, shadowAlpha: 0.55, shadowBlur: 24
        )
        let iconRect = CGRect(x: rect.maxX - 88, y: rect.midY - 30, width: 60, height: 60)
        fillRounded(ctx, iconRect, radius: 18, fill: rgba(notif.badgeHex, 0.95))
        drawText(ctx, notif.badgeChar, rect: CGRect(x: iconRect.minX, y: iconRect.minY + 10, width: 60, height: 42), size: 26, bold: true, hex: 0xFFFFFF, align: .center, rtl: false)
        drawText(ctx, notif.app, rect: CGRect(x: rect.minX + 115, y: rect.maxY - 44, width: cardW - 220, height: 32), size: 20, bold: true, hex: 0x94A3B8, align: .right)
        drawText(ctx, "الآن", rect: CGRect(x: rect.minX + 24, y: rect.maxY - 44, width: 85, height: 32), size: 18, bold: false, hex: 0x64748B, align: .left)
        drawText(ctx, notif.msg, rect: CGRect(x: rect.minX + 24, y: rect.minY + 15, width: cardW - 130, height: 46), size: 29, bold: true, hex: 0xF8FAFC, align: .right)
        ctx.restoreGState()
    }
}

func drawScene2(_ ctx: CGContext, W: CGFloat, H: CGFloat, t: Double, cfg: TimelineConfig) {
    let localT = t - cfg.tScene2
    let dur = max(1.0, cfg.tScene3 - cfg.tScene2)
    let p = clamp01(localT / dur)

    // Smooth silky stabilized gimbal dolly-in on confident sunlit Egyptian entrepreneur
    let zoom = 1.03 + 0.09 * CGFloat(easeOutCubic(p))
    let panX = CGFloat(-18.0 + 36.0 * easeInOutCubic(p))
    drawPlateKenBurns(ctx, image: scene2Plate, width: W, height: H, zoom: zoom, panX: panX, panY: 0, darkTint: 0.20)

    // Warm golden rim ambient flare top-left (startRadius: 0 for silky zero-artifact falloff)
    let sunGrad = CGGradient(colorsSpace: deviceRGB, colors: [rgba(0xF59E0B, 0.16), rgba(0x10B981, 0.05), rgba(0x000000, 0.0)] as CFArray, locations: [0, 0.5, 1])!
    ctx.drawRadialGradient(sunGrad, startCenter: CGPoint(x: 160, y: H - 220), startRadius: 0, endCenter: CGPoint(x: 160, y: H - 220), endRadius: 680, options: [])

    // AFTER EFFECTS TRACK-MATTE KINETIC TYPOGRAPHY (No bulky box — clean mask slide from emerald bar!)
    let barProg = CGFloat(easeOutExpo(localT * 2.2))
    let barRect = CGRect(x: W - 96, y: H - 560 + (1.0 - barProg) * 290, width: 10, height: 290 * barProg)
    fillRounded(ctx, barRect, radius: 5, fill: rgba(0x10B981, 0.95))

    let maskRect = CGRect(x: 70, y: H - 580, width: W - 184, height: 330)
    ctx.saveGState()
    ctx.clip(to: maskRect)
    let slide1 = CGFloat(1.0 - easeOutExpo((localT - 0.12) * 1.9)) * 420.0
    let slide2 = CGFloat(1.0 - easeOutExpo((localT - 0.28) * 1.8)) * 520.0
    let slide3 = CGFloat(1.0 - easeOutExpo((localT - 0.48) * 1.7)) * 460.0

    drawText(ctx, "تخيّل الفرق في شغلك", rect: CGRect(x: 80 + slide1, y: H - 332, width: W - 200, height: 54), size: 32, bold: true, hex: 0x34D399, align: .right, shadowBlur: 12)
    drawText(ctx, "فريق تسويق ومبيعات ذكي", rect: CGRect(x: 80 + slide2, y: H - 455, width: W - 200, height: 118), size: 68, bold: true, hex: 0xFFFFFF, align: .right, shadowBlur: 18)
    drawText(ctx, "شغال معاك طول اليوم  •  24/7", rect: CGRect(x: 80 + slide3, y: H - 538, width: W - 200, height: 68), size: 38, bold: true, hex: 0x38BDF8, align: .right, shadowBlur: 14)
    ctx.restoreGState()

    // Floating Apple-Glass Growth Telemetry Card with live animated rising sparkline
    let cardT = localT - 0.65
    if cardT > 0 {
        let sp = CGFloat(springOvershoot(cardT * 1.35))
        let cardW: CGFloat = 920, cardH: CGFloat = 245
        let cy: CGFloat = 460 - (1.0 - sp) * 180
        let cardR = CGRect(x: (W - cardW) / 2.0, y: cy, width: cardW, height: cardH)

        ctx.saveGState()
        ctx.setAlpha(CGFloat(clamp01(cardT * 4.0)))
        fillRounded(ctx, cardR, radius: 34, fill: rgba(0x0B1222, 0.80), stroke: rgba(0x10B981, 0.55), lw: 2, shadowAlpha: 0.55, shadowBlur: 32)
        drawGlossSweep(ctx, rect: cardR, radius: 34, phase: localT * 0.45, alpha: 0.16)

        drawText(ctx, "أداء المبيعات والرد الفوري", rect: CGRect(x: cardR.minX + 36, y: cardR.maxY - 68, width: cardW - 72, height: 42), size: 28, bold: true, hex: 0xE2E8F0, align: .right)
        drawText(ctx, "الرد الذكي: فوري  •  محتوى منتظم  •  طلبات منظمة", rect: CGRect(x: cardR.minX + 36, y: cardR.maxY - 110, width: cardW - 72, height: 36), size: 22, bold: false, hex: 0x34D399, align: .right)

        // Animated rising emerald growth sparkline curve
        let chartProg = clamp01((cardT - 0.25) / 1.4)
        let pts: [CGPoint] = [
            CGPoint(x: cardR.minX + 46, y: cardR.minY + 34),
            CGPoint(x: cardR.minX + 190, y: cardR.minY + 52),
            CGPoint(x: cardR.minX + 335, y: cardR.minY + 46),
            CGPoint(x: cardR.minX + 485, y: cardR.minY + 86),
            CGPoint(x: cardR.minX + 660, y: cardR.minY + 98),
            CGPoint(x: cardR.minX + 865, y: cardR.minY + 132),
        ]
        if chartProg > 0.02 {
            let maxSeg = Double(pts.count - 1) * chartProg
            let fullIdx = Int(floor(maxSeg))
            let rem = CGFloat(maxSeg - Double(fullIdx))
            let path = CGMutablePath()
            path.move(to: pts[0])
            var tip = pts[0]
            for i in 0..<fullIdx {
                path.addLine(to: pts[i + 1])
                tip = pts[i + 1]
            }
            if fullIdx < pts.count - 1 {
                let a = pts[fullIdx], b = pts[fullIdx + 1]
                tip = CGPoint(x: a.x + (b.x - a.x) * rem, y: a.y + (b.y - a.y) * rem)
                path.addLine(to: tip)
            }
            ctx.saveGState()
            ctx.addPath(path)
            ctx.setStrokeColor(rgba(0x10B981, 0.95))
            ctx.setLineWidth(6)
            ctx.setLineCap(.round)
            ctx.setLineJoin(.round)
            ctx.setShadow(offset: .zero, blur: 16, color: rgba(0x10B981, 0.8))
            ctx.strokePath()
            // Glowing active endpoint dot
            ctx.setFillColor(rgba(0xFFFFFF, 1.0))
            ctx.fillEllipse(in: CGRect(x: tip.x - 9, y: tip.y - 9, width: 18, height: 18))
            ctx.restoreGState()
        }
        ctx.restoreGState()
    }
}

func drawScene3(_ ctx: CGContext, W: CGFloat, H: CGFloat, t: Double, cfg: TimelineConfig) {
    let localT = t - cfg.tScene3
    let dur = max(1.0, cfg.tScene4 - cfg.tScene3)
    let p = clamp01(localT / dur)

    // Editorial e-commerce studio desk B-roll with smooth push-in
    let zoom = 1.04 + 0.10 * CGFloat(p)
    drawPlateKenBurns(ctx, image: scene3Plate, width: W, height: H, zoom: zoom, panX: CGFloat(14.0 - 28.0 * p), panY: 0, darkTint: 0.42)

    // Split Scene 3 into 3 snappy agency beats synced to the voiceover words!
    if p < 0.34 {
        // BEAT 3A: "بيساعدك تجهز محتوى صفحتك" — 3D Cascading Social Content Grid + Calendar Strip
        let bp = clamp01(p / 0.34)
        let sp = CGFloat(springOvershoot(localT * 2.0))
        fillRounded(ctx, CGRect(x: 240, y: H - 235, width: 600, height: 68), radius: 34, fill: rgba(0x2563EB, 0.28), stroke: rgba(0x60A5FA, 0.85), lw: 2)
        drawText(ctx, "01  •  محتوى صفحتك جاهز باللهجة المصرية", rect: CGRect(x: 250, y: H - 230, width: 580, height: 52), size: 28, bold: true, hex: 0xFFFFFF, align: .center)

        let cards: [(CGImage?, CGFloat, CGFloat, CGFloat)] = [
            (restCardImg, 130, 810, -8.5),
            (agencyCardImg, 550, 830, 8.5),
            (fashionCardImg, 315, 860, 0.0),
        ]
        for (i, c) in cards.enumerated() {
            let cs = CGFloat(springOvershoot((localT - Double(i) * 0.14) * 2.2))
            if cs <= 0.01 { continue }
            let cw: CGFloat = (i == 2 ? 450 : 390), ch: CGFloat = cw * 1.25
            let cr = CGRect(x: c.1, y: c.2 - (1.0 - cs) * 260, width: cw, height: ch)
            ctx.saveGState()
            ctx.translateBy(x: cr.midX, y: cr.midY)
            ctx.rotate(by: c.3 * .pi / 180.0 * cs)
            ctx.scaleBy(x: 0.8 + 0.2 * cs, y: 0.8 + 0.2 * cs)
            ctx.translateBy(x: -cr.midX, y: -cr.midY)
            fillRounded(ctx, cr, radius: 28, fill: rgba(0x0F172A, 0.95), stroke: rgba(0x38BDF8, i == 2 ? 0.9 : 0.4), lw: 3, shadowAlpha: 0.65, shadowBlur: 34)
            if let im = c.0 {
                let clip = CGPath(roundedRect: cr.insetBy(dx: 3, dy: 3), cornerWidth: 26, cornerHeight: 26, transform: nil)
                ctx.addPath(clip)
                ctx.clip()
                ctx.draw(im, in: cr)
            }
            drawGlossSweep(ctx, rect: cr, radius: 28, phase: bp * 1.3 + Double(i) * 0.25, alpha: 0.28)
            ctx.restoreGState()
        }
        // Calendar check pill
        let calR = CGRect(x: 150, y: 540 - (1.0 - sp) * 80, width: 780, height: 112)
        fillRounded(ctx, calR, radius: 26, fill: rgba(0x0B1222, 0.88), stroke: rgba(0x10B981, 0.7), lw: 2, shadowAlpha: 0.5)
        drawText(ctx, "✓ خطة 30 يوم محتوى  •  جدولة معتمدة  •  كوبي مصري", rect: CGRect(x: calR.minX + 20, y: calR.minY + 28, width: 740, height: 56), size: 29, bold: true, hex: 0x34D399, align: .center)

    } else if p < 0.58 {
        // BEAT 3B: "وتصمم عروضك" — Hero Editorial Promo Card Pop + Metallic Light Sheen
        let bt = (p - 0.34) / 0.24
        let sp = CGFloat(springOvershoot(bt * 2.4, damping: 5.8, freq: 14.0))
        fillRounded(ctx, CGRect(x: 240, y: H - 235, width: 600, height: 68), radius: 34, fill: rgba(0x10B981, 0.25), stroke: rgba(0x34D399, 0.9), lw: 2)
        drawText(ctx, "02  •  تصاميم وعروض احترافية بهويتك", rect: CGRect(x: 250, y: H - 230, width: 580, height: 52), size: 28, bold: true, hex: 0xFFFFFF, align: .center)

        let cw: CGFloat = 650, ch: CGFloat = 812
        let cr = CGRect(x: (W - cw) / 2.0, y: 690, width: cw, height: ch)
        ctx.saveGState()
        ctx.translateBy(x: cr.midX, y: cr.midY)
        ctx.scaleBy(x: 0.72 + 0.28 * sp, y: 0.72 + 0.28 * sp)
        ctx.rotate(by: (-2.5 + 2.5 * sp) * .pi / 180.0)
        ctx.translateBy(x: -cr.midX, y: -cr.midY)
        fillRounded(ctx, cr, radius: 38, fill: rgba(0x0F172A, 1.0), stroke: rgba(0x38BDF8, 0.85), lw: 3.5, shadowAlpha: 0.75, shadowBlur: 44)
        if let im = fashionCardImg {
            ctx.saveGState()
            ctx.addPath(CGPath(roundedRect: cr.insetBy(dx: 4, dy: 4), cornerWidth: 34, cornerHeight: 34, transform: nil))
            ctx.clip()
            ctx.draw(im, in: cr)
            ctx.restoreGState()
        }
        drawGlossSweep(ctx, rect: cr, radius: 38, phase: bt * 1.4, alpha: 0.38)
        ctx.restoreGState()

        // Floating animated stamp badge
        let badgeS = CGFloat(springOvershoot((bt - 0.22) * 3.0))
        if badgeS > 0.01 {
            let br = CGRect(x: 100, y: 550, width: 410, height: 105)
            ctx.saveGState()
            ctx.translateBy(x: br.midX, y: br.midY)
            ctx.scaleBy(x: badgeS, y: badgeS)
            ctx.rotate(by: -4.0 * .pi / 180.0)
            ctx.translateBy(x: -br.midX, y: -br.midY)
            fillRounded(ctx, br, radius: 24, fill: rgba(0x10B981, 0.95), stroke: rgba(0xFFFFFF, 0.7), lw: 2, shadowAlpha: 0.6)
            drawText(ctx, "جاهز للنشر والإعلانات ✓", rect: CGRect(x: br.minX + 16, y: br.minY + 26, width: 378, height: 52), size: 30, bold: true, hex: 0x052E16, align: .center)
            ctx.restoreGState()
        }

    } else {
        // BEAT 3C: "وترد على استفسارات عملائك وتنظم طلباتك" — Realistic iPhone 16 Pro Live AI Chat + Order Toast!
        let bt = (p - 0.58) / 0.42
        let phoneSp = CGFloat(springOvershoot(bt * 2.5, damping: 6.4, freq: 12.5))
        fillRounded(ctx, CGRect(x: 205, y: H - 220, width: 670, height: 68), radius: 34, fill: rgba(0x06B6D4, 0.25), stroke: rgba(0x22D3EE, 0.9), lw: 2)
        drawText(ctx, "03  •  رد ذكي فوري وتنظيم تلقائي للأوردرات", rect: CGRect(x: 215, y: H - 215, width: 650, height: 52), size: 28, bold: true, hex: 0xFFFFFF, align: .center)

        let pw: CGFloat = 720, ph: CGFloat = 1090
        let py: CGFloat = 510 - (1.0 - phoneSp) * 420
        let phoneRect = CGRect(x: (W - pw) / 2.0, y: py, width: pw, height: ph)

        // Metallic Titanium Bezel + Dark OLED Glass Screen
        fillRounded(ctx, phoneRect, radius: 74, fill: rgba(0x050811, 0.98), stroke: rgba(0x64748B, 0.95), lw: 7, shadowAlpha: 0.80, shadowBlur: 52)
        fillRounded(ctx, phoneRect.insetBy(dx: 10, dy: 10), radius: 64, fill: rgba(0x0B1120, 1.0), stroke: rgba(0x1E293B, 0.9), lw: 1.5)
        // Dynamic Island Pill
        fillRounded(ctx, CGRect(x: phoneRect.midX - 96, y: phoneRect.maxY - 58, width: 192, height: 34), radius: 17, fill: rgba(0x000000, 1.0))

        // Chat Header inside iPhone
        let hdrY = phoneRect.maxY - 148
        fillRounded(ctx, CGRect(x: phoneRect.minX + 26, y: hdrY, width: pw - 52, height: 76), radius: 22, fill: rgba(0x111827, 0.95))
        ctx.setFillColor(rgba(0x10B981, 1.0))
        ctx.fillEllipse(in: CGRect(x: phoneRect.maxX - 78, y: hdrY + 26, width: 22, height: 22))
        drawText(ctx, "مساعد مبيعات متجرك الذكي", rect: CGRect(x: phoneRect.minX + 180, y: hdrY + 34, width: pw - 274, height: 34), size: 24, bold: true, hex: 0xF8FAFC, align: .right)
        drawText(ctx, "متصل الآن  •  يرد خلال ثواني", rect: CGRect(x: phoneRect.minX + 180, y: hdrY + 8, width: pw - 274, height: 28), size: 18, bold: false, hex: 0x34D399, align: .right)

        // Bubble 1: Customer Inquiry (appears immediately)
        let b1Sp = CGFloat(springOvershoot((bt - 0.06) * 3.5))
        if b1Sp > 0.01 {
            let b1 = CGRect(x: phoneRect.minX + 36, y: hdrY - 155, width: 520, height: 126)
            ctx.saveGState()
            ctx.setAlpha(clamp01(Double(b1Sp) * 2.0))
            fillRounded(ctx, b1, radius: 26, fill: rgba(0x1E293B, 0.98), stroke: rgba(0x334155, 0.9), lw: 1.5)
            drawText(ctx, "مساء الخير، الهودي الأوفر سايز\nمتاح مقاس L والتوصيل بكام؟", rect: b1.insetBy(dx: 22, dy: 20), size: 26, bold: true, hex: 0xF1F5F9, align: .right)
            ctx.restoreGState()
        }

        // Typing dots indicator (between 0.20 and 0.34)
        if bt >= 0.18 && bt < 0.34 {
            let tyR = CGRect(x: phoneRect.maxX - 180, y: hdrY - 240, width: 140, height: 58)
            fillRounded(ctx, tyR, radius: 22, fill: rgba(0x064E3B, 0.92))
            for d in 0..<3 {
                let bounce = CGFloat(sin(t * 14.0 + Double(d) * 1.1) * 5.0)
                ctx.setFillColor(rgba(0x6EE7B7, 0.95))
                ctx.fillEllipse(in: CGRect(x: tyR.minX + 34 + CGFloat(d) * 30, y: tyR.midY - 7 + bounce, width: 14, height: 14))
            }
        }

        // Bubble 2: Instant Verified AI Reply (appears at bt >= 0.33)
        let b2Sp = CGFloat(springOvershoot((bt - 0.33) * 3.5))
        if b2Sp > 0.01 {
            let b2 = CGRect(x: phoneRect.maxX - 590, y: hdrY - 398, width: 554, height: 215)
            ctx.saveGState()
            ctx.setAlpha(clamp01(Double(b2Sp) * 2.0))
            fillRounded(ctx, b2, radius: 26, fill: rgba(0x065F46, 0.96), stroke: rgba(0x10B981, 0.85), lw: 2)
            drawText(ctx, "أهلاً بحضرتك! ✨\nمتاح مقاسات M / L / XL بسعر 750 ج.م\nوالتوصيل للقاهرة والإسكندرية خلال 48 ساعة.\nأأكدلك الأوردر دلوقتي؟", rect: b2.insetBy(dx: 22, dy: 18), size: 25, bold: true, hex: 0xECFDF5, align: .right)
            ctx.restoreGState()
        }

        // Bubble 3: Customer Confirms (bt >= 0.44)
        let b3Sp = CGFloat(springOvershoot((bt - 0.44) * 4.0))
        if b3Sp > 0.01 {
            let b3 = CGRect(x: phoneRect.minX + 36, y: hdrY - 500, width: 360, height: 80)
            ctx.saveGState()
            ctx.setAlpha(clamp01(Double(b3Sp) * 2.0))
            fillRounded(ctx, b3, radius: 24, fill: rgba(0x1E293B, 0.98), stroke: rgba(0x334155, 0.9), lw: 1.5)
            drawText(ctx, "أيوة تمام، احجزلي مقاس L 👍", rect: b3.insetBy(dx: 18, dy: 18), size: 25, bold: true, hex: 0xF8FAFC, align: .right)
            ctx.restoreGState()
        }

        // Order Confirmed Green Toast dropping cleanly inside iPhone (synced to UI chime!)
        let toastLocal = t - (cfg.chimeTime - 0.35)
        if toastLocal > 0 {
            let tsp = CGFloat(springOvershoot(toastLocal * 2.8, damping: 5.8, freq: 14.0))
            let tr = CGRect(x: phoneRect.minX + 34, y: phoneRect.minY + 130 - (1.0 - tsp) * 90, width: pw - 68, height: 132)
            ctx.saveGState()
            ctx.setAlpha(CGFloat(clamp01(toastLocal * 5.0)))
            fillRounded(ctx, tr, radius: 28, fill: rgba(0x10B981, 0.96), stroke: rgba(0xFFFFFF, 0.85), lw: 2.5, shadowAlpha: 0.65, shadowBlur: 26)
            drawGlossSweep(ctx, rect: tr, radius: 28, phase: toastLocal * 0.9, alpha: 0.40)
            drawText(ctx, "✓  تم تسجيل وتأكيد الأوردر #1042", rect: CGRect(x: tr.minX + 20, y: tr.maxY - 62, width: tr.width - 40, height: 42), size: 28, bold: true, hex: 0x052E16, align: .center)
            drawText(ctx, "هودي أوفر سايز (L)  •  750 ج.م  •  تم الإرسال للشحن", rect: CGRect(x: tr.minX + 20, y: tr.minY + 20, width: tr.width - 40, height: 38), size: 22, bold: true, hex: 0x064E3B, align: .center)
            ctx.restoreGState()
        }

        // Sleek iOS Chat Input Bar & Home Indicator at bottom of iPhone
        let inpR = CGRect(x: phoneRect.minX + 34, y: phoneRect.minY + 42, width: pw - 68, height: 64)
        fillRounded(ctx, inpR, radius: 32, fill: rgba(0x111827, 0.95), stroke: rgba(0x334155, 0.7), lw: 1.5)
        fillRounded(ctx, CGRect(x: inpR.minX + 10, y: inpR.minY + 10, width: 44, height: 44), radius: 22, fill: rgba(0x2563EB, 0.95))
        drawText(ctx, "↑", rect: CGRect(x: inpR.minX + 10, y: inpR.minY + 12, width: 44, height: 38), size: 26, bold: true, hex: 0xFFFFFF, align: .center, rtl: false)
        drawText(ctx, "اكتب رسالتك هنا...", rect: CGRect(x: inpR.minX + 70, y: inpR.minY + 15, width: inpR.width - 96, height: 34), size: 21, bold: false, hex: 0x64748B, align: .right)
        fillRounded(ctx, CGRect(x: phoneRect.midX - 95, y: phoneRect.minY + 18, width: 190, height: 8), radius: 4, fill: rgba(0x475569, 0.8))
    }
}

func drawScene4(_ ctx: CGContext, W: CGFloat, H: CGFloat, t: Double, cfg: TimelineConfig) {
    let localT = t - cfg.tScene4
    let dur = max(1.0, cfg.tScene5 - cfg.tScene4)
    let p = clamp01(localT / dur)

    // Luxury Apple-Keynote obsidian glass backdrop with silky zoom
    let zoom = 1.05 + 0.14 * CGFloat(p)
    drawPlateKenBurns(ctx, image: archPlate, width: W, height: H, zoom: zoom, panX: CGFloat(sin(localT * 0.6) * 26.0), panY: 0, darkTint: 0.30)

    // Radial Cobalt + Emerald burst right on Sub-Bass Impact (startRadius: 0)
    let flashA = CGFloat(max(0.0, 0.55 * exp(-localT * 3.8)))
    let burstGrad = CGGradient(colorsSpace: deviceRGB, colors: [rgba(0x38BDF8, flashA + 0.16), rgba(0x10B981, flashA * 0.6 + 0.08), rgba(0x000000, 0.0)] as CFArray, locations: [0, 0.45, 1])!
    ctx.drawRadialGradient(burstGrad, startCenter: CGPoint(x: W / 2, y: 1290), startRadius: 0, endCenter: CGPoint(x: W / 2, y: 1290), endRadius: 560, options: [])

    // Subtle floating 3D parallax bokeh particles
    for i in 0..<18 {
        let px = CGFloat((i * 173 + 90) % Int(W))
        let py = CGFloat(((Double(i) * 140.0 + localT * (48.0 + Double(i % 4) * 18.0)).truncatingRemainder(dividingBy: Double(H))))
        let r = CGFloat(4 + (i % 4) * 3)
        ctx.setFillColor(rgba(i % 2 == 0 ? 0x38BDF8 : 0x10B981, 0.25))
        ctx.fillEllipse(in: CGRect(x: px, y: py, width: r, height: r))
    }

    // Hero Power To Tech Squircle Brand Mark with Spring Pop + Gloss Sweep
    let logoSp = CGFloat(springOvershoot(localT * 1.9, damping: 5.5, freq: 13.0))
    let lSize: CGFloat = 290
    let lr = CGRect(x: (W - lSize) / 2.0, y: 1175, width: lSize, height: lSize)
    ctx.saveGState()
    ctx.translateBy(x: lr.midX, y: lr.midY)
    ctx.scaleBy(x: max(0.01, logoSp), y: max(0.01, logoSp))
    ctx.translateBy(x: -lr.midX, y: -lr.midY)
    fillRounded(ctx, lr, radius: 66, fill: rgba(0x090D1A, 1.0), stroke: rgba(0x38BDF8, 0.85), lw: 3.5, shadowAlpha: 0.75, shadowBlur: 48)
    if let im = logoImg {
        ctx.saveGState()
        ctx.addPath(CGPath(roundedRect: lr.insetBy(dx: 4, dy: 4), cornerWidth: 62, cornerHeight: 62, transform: nil))
        ctx.clip()
        ctx.draw(im, in: lr)
        ctx.restoreGState()
    }
    drawGlossSweep(ctx, rect: lr, radius: 66, phase: localT * 0.55, alpha: 0.45)
    ctx.restoreGState()

    // Masked Kinetic Wordmark + Laser Underline Wipe
    let textSp = CGFloat(easeOutExpo((localT - 0.20) * 1.8))
    drawText(ctx, "POWER TO TECH", rect: CGRect(x: 90, y: 1055 - (1.0 - textSp) * 45, width: W - 180, height: 86), size: 62, bold: true, hex: 0xFFFFFF, alpha: textSp, align: .center, rtl: false, shadowBlur: 18)

    let lineW = 480 * CGFloat(easeOutExpo((localT - 0.35) * 1.9))
    fillRounded(ctx, CGRect(x: (W - lineW) / 2.0, y: 1032, width: max(4, lineW), height: 6), radius: 3, fill: rgba(0x10B981, 0.95))

    let subSp = CGFloat(easeOutExpo((localT - 0.55) * 1.6))
    drawText(ctx, "حلول ذكاء اصطناعي معمولة\nعلشان تناسب طبيعة شغلك", rect: CGRect(x: 90, y: 825 - (1.0 - subSp) * 40, width: W - 180, height: 180), size: 48, bold: true, hex: 0xE2E8F0, alpha: subSp, align: .center, rtl: true, shadowBlur: 14)

    // 5 Frosted-Glass Industry Pills staggering in smoothly
    let pills = ["ملابس وأزياء", "مطاعم وكافيهات", "تجميل وعناية", "سوبر ماركت", "وكالات تسويق"]
    let pillCoords: [(CGFloat, CGFloat, CGFloat)] = [
        (565, 695, 340), (175, 695, 360),
        (600, 590, 320), (245, 590, 325),
        (360, 485, 360),
    ]
    for (i, label) in pills.enumerated() {
        let ps = CGFloat(springOvershoot((localT - 0.95 - Double(i) * 0.14) * 2.2))
        if ps <= 0.01 { continue }
        let (px, py, pw) = pillCoords[i]
        let bob = CGFloat(sin(localT * 2.6 + Double(i)) * 5.0)
        let pr = CGRect(x: px, y: py + bob, width: pw, height: 74)
        ctx.saveGState()
        ctx.translateBy(x: pr.midX, y: pr.midY)
        ctx.scaleBy(x: ps, y: ps)
        ctx.translateBy(x: -pr.midX, y: -pr.midY)
        fillRounded(ctx, pr, radius: 37, fill: rgba(0x0F172A, 0.84), stroke: rgba(i % 2 == 0 ? 0x38BDF8 : 0x10B981, 0.72), lw: 2, shadowAlpha: 0.45)
        drawText(ctx, label, rect: CGRect(x: pr.minX + 12, y: pr.minY + 14, width: pw - 24, height: 46), size: 28, bold: true, hex: 0xF8FAFC, align: .center)
        ctx.restoreGState()
    }
}

func drawScene5(_ ctx: CGContext, W: CGFloat, H: CGFloat, t: Double, duration: Double, cfg: TimelineConfig) {
    let localT = t - cfg.tScene5
    let dur = max(1.0, duration - cfg.tScene5)
    let p = clamp01(localT / dur)

    drawPlateKenBurns(ctx, image: archPlate, width: W, height: H, zoom: 1.08 + 0.08 * CGFloat(p), panX: 0, panY: 0, darkTint: 0.45)

    // Warm emerald-cobalt aura behind CTA (startRadius: 0)
    let aura = CGGradient(colorsSpace: deviceRGB, colors: [rgba(0x10B981, 0.25), rgba(0x2563EB, 0.16), rgba(0x000000, 0.0)] as CFArray, locations: [0, 0.5, 1])!
    ctx.drawRadialGradient(aura, startCenter: CGPoint(x: W / 2, y: 960), startRadius: 0, endCenter: CGPoint(x: W / 2, y: 960), endRadius: 560, options: [])

    // Clean top brand lockup
    if let im = logoImg {
        let lr = CGRect(x: (W - 140) / 2.0, y: 1515, width: 140, height: 140)
        ctx.saveGState()
        ctx.addPath(CGPath(roundedRect: lr, cornerWidth: 32, cornerHeight: 32, transform: nil))
        ctx.clip()
        ctx.draw(im, in: lr)
        ctx.restoreGState()
    }
    drawText(ctx, "POWER TO TECH", rect: CGRect(x: 90, y: 1440, width: W - 180, height: 56), size: 38, bold: true, hex: 0xE2E8F0, align: .center, rtl: false)

    // Bold Masked Commercial CTA Headline
    let hSp = CGFloat(easeOutExpo(localT * 1.8))
    drawText(ctx, "جاهز تكبّر مشروعك؟", rect: CGRect(x: 90, y: 1220 - (1.0 - hSp) * 50, width: W - 180, height: 130), size: 76, bold: true, hex: 0xFFFFFF, alpha: hSp, align: .center, shadowBlur: 20)
    drawText(ctx, "ركز في شغلك وسيب التسويق والمبيعات علينا.", rect: CGRect(x: 90, y: 1125 - (1.0 - hSp) * 35, width: W - 180, height: 76), size: 38, bold: true, hex: 0x34D399, alpha: hSp, align: .center, shadowBlur: 12)

    // Pulsing Glowing Gradient CTA Button with continuous metallic gloss sweep!
    let btnSp = CGFloat(springOvershoot((localT - 0.25) * 2.0, damping: 5.5, freq: 13.0))
    let btnW: CGFloat = 740, btnH: CGFloat = 136
    let btnR = CGRect(x: (W - btnW) / 2.0, y: 900, width: btnW, height: btnH)

    // Expanding subtle pulse ring
    let ringPhase = (localT * 0.85).truncatingRemainder(dividingBy: 1.0)
    let ringGrow = CGFloat(ringPhase * 42.0)
    let ringAlpha = CGFloat((1.0 - ringPhase) * 0.55)
    fillRounded(ctx, btnR.insetBy(dx: -ringGrow, dy: -ringGrow * 0.55), radius: 68 + ringGrow * 0.4, fill: rgba(0x10B981, 0.0), stroke: rgba(0x34D399, ringAlpha), lw: 3)

    ctx.saveGState()
    ctx.translateBy(x: btnR.midX, y: btnR.midY)
    ctx.scaleBy(x: max(0.01, btnSp), y: max(0.01, btnSp))
    ctx.translateBy(x: -btnR.midX, y: -btnR.midY)
    // Gradient fill inside button
    let btnPath = CGPath(roundedRect: btnR, cornerWidth: 68, cornerHeight: 68, transform: nil)
    ctx.saveGState()
    ctx.setShadow(offset: CGSize(width: 0, height: -10), blur: 36, color: rgba(0x10B981, 0.55))
    ctx.addPath(btnPath)
    ctx.setFillColor(rgba(0x2563EB, 1.0))
    ctx.fillPath()
    ctx.restoreGState()

    ctx.saveGState()
    ctx.addPath(btnPath)
    ctx.clip()
    let bgGrad = CGGradient(colorsSpace: deviceRGB, colors: [rgba(0x2563EB, 1.0), rgba(0x06B6D4, 1.0), rgba(0x10B981, 1.0)] as CFArray, locations: [0, 0.52, 1])!
    ctx.drawLinearGradient(bgGrad, start: CGPoint(x: btnR.minX, y: btnR.midY), end: CGPoint(x: btnR.maxX, y: btnR.midY), options: [])
    ctx.restoreGState()

    drawGlossSweep(ctx, rect: btnR, radius: 68, phase: localT * 0.72, alpha: 0.42)
    drawText(ctx, "ابعتلنا رسالة دلوقتي", rect: CGRect(x: btnR.minX + 20, y: btnR.minY + 30, width: btnW - 40, height: 76), size: 48, bold: true, hex: 0xFFFFFF, align: .center, shadowBlur: 8)
    ctx.restoreGState()

    // Transparent Offer & Trust Strip
    let trustA = CGFloat(easeOutCubic((localT - 0.55) * 1.8))
    fillRounded(ctx, CGRect(x: 110, y: 710, width: W - 220, height: 114), radius: 28, fill: rgba(0x0F172A, 0.80 * trustA), stroke: rgba(0x334155, 0.8 * trustA), lw: 1.8)
    drawText(ctx, "نموذج عملي مجاني لمشروعك قبل أي اتفاق", rect: CGRect(x: 130, y: 764, width: W - 260, height: 42), size: 28, bold: true, hex: 0xF8FAFC, alpha: trustA, align: .center)
    drawText(ctx, "باقات شهرية واضحة تبدأ من 999 ج.م  •  Your Intelligent Business Partner", rect: CGRect(x: 130, y: 722, width: W - 260, height: 36), size: 22, bold: false, hex: 0x94A3B8, alpha: trustA, align: .center)

    // Smooth commercial fade-to-obsidian over final 0.85s
    let fadeOut = clamp01((t - (duration - 0.85)) / 0.85)
    if fadeOut > 0 {
        ctx.setFillColor(rgba(0x050811, CGFloat(fadeOut)))
        ctx.fill(CGRect(x: 0, y: 0, width: W, height: H))
    }
}

// ---------- WHIP-PAN LIGHT-LEAK TRANSITION OVERLAY ----------
func drawAnamorphicTransition(_ ctx: CGContext, W: CGFloat, H: CGFloat, t: Double, cutTimes: [Double]) {
    for ct in cutTimes {
        let dt = abs(t - ct)
        if dt < 0.22 {
            let k = CGFloat(1.0 - dt / 0.22)
            let peak = k * k
            // Warm amber + cyan anamorphic diagonal flash sweep
            let sweepX = W * CGFloat(0.5 + (t - ct) * 4.5)
            let flGrad = CGGradient(
                colorsSpace: deviceRGB,
                colors: [rgba(0x000000, 0.0), rgba(0x38BDF8, 0.45 * peak), rgba(0xFFFFFF, 0.72 * peak), rgba(0xF59E0B, 0.42 * peak), rgba(0x000000, 0.0)] as CFArray,
                locations: [0.0, 0.28, 0.5, 0.74, 1.0]
            )!
            ctx.saveGState()
            ctx.drawLinearGradient(flGrad, start: CGPoint(x: sweepX - 420, y: 0), end: CGPoint(x: sweepX + 420, y: H), options: [])
            ctx.restoreGState()
        }
    }
}

// ---------- PRO AGENCY REELS SUBTITLES (Zero Bulky Box!) ----------
func drawReelsSubtitle(_ ctx: CGContext, W: CGFloat, t: Double, cues: [SubtitleCue]) {
    guard let active = cues.first(where: { t >= $0.start && t <= $0.end + 0.12 }) else { return }
    let local = t - active.start
    let pop = CGFloat(springOvershoot(local * 5.0, damping: 7.5, freq: 14.0))
    let rect = CGRect(x: 74, y: 200, width: W - 148, height: 185)
    ctx.saveGState()
    ctx.translateBy(x: rect.midX, y: rect.midY)
    let sc = 0.90 + 0.10 * pop
    ctx.scaleBy(x: sc, y: sc)
    ctx.translateBy(x: -rect.midX, y: -rect.midY)
    // Soft cinematic text glow stroke effect (render subtle dark halo behind bold crisp white text)
    drawText(ctx, active.text, rect: rect.offsetBy(dx: 0, dy: -2), size: 46, bold: true, hex: 0x000000, alpha: 0.70, align: .center, rtl: true, shadowBlur: 18, shadowAlpha: 0.95)
    drawText(ctx, active.text, rect: rect, size: 46, bold: true, hex: 0xFFFFFF, alpha: 1.0, align: .center, rtl: true, shadowBlur: 14, shadowAlpha: 0.90)
    ctx.restoreGState()
}

// ---------- MASTER 30FPS VIDEO RENDERER ----------
func renderProCommercial(cfg: TimelineConfig, includeSubtitles: Bool, outURL: URL, thumbURL: URL?) throws {
    let width = 1080
    let height = 1920
    let fps: Int32 = 30

    let audioAsset = AVURLAsset(url: cfg.audioURL)
    let totalDuration = CMTimeGetSeconds(audioAsset.duration)
    let totalFrames = Int(totalDuration * Double(fps))
    let cues = includeSubtitles ? parseSRT(cfg.srtURL, offset: 0.45) : []
    let cutTimes = [cfg.tScene2, cfg.tScene3, cfg.tScene4, cfg.tScene5]

    let tempURL = rendersDir.appendingPathComponent("tmp_pro_\(UUID().uuidString).mp4")
    try? fm.removeItem(at: tempURL)
    try? fm.removeItem(at: outURL)

    let writer = try AVAssetWriter(outputURL: tempURL, fileType: .mp4)
    let videoSettings: [String: Any] = [
        AVVideoCodecKey: AVVideoCodecType.h264,
        AVVideoWidthKey: width,
        AVVideoHeightKey: height,
        AVVideoCompressionPropertiesKey: [
            AVVideoAverageBitRateKey: 7_500_000,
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

    let W = CGFloat(width), H = CGFloat(height)
    let ciCtx = CIContext()
    var savedThumb = false
    var savedPreviewShots = Set<Int>()

    for f in 0..<totalFrames {
        while !input.isReadyForMoreMediaData { Thread.sleep(forTimeInterval: 0.002) }
        var pbOut: CVPixelBuffer?
        CVPixelBufferPoolCreatePixelBuffer(nil, adaptor.pixelBufferPool!, &pbOut)
        guard let pb = pbOut else { continue }
        let t = Double(f) / Double(fps)

        CVPixelBufferLockBaseAddress(pb, [])
        if let ctx = CGContext(
            data: CVPixelBufferGetBaseAddress(pb),
            width: width, height: height, bitsPerComponent: 8,
            bytesPerRow: CVPixelBufferGetBytesPerRow(pb), space: deviceRGB,
            bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue
        ) {
            ctx.interpolationQuality = .high
            // Render active commercial scene
            if t < cfg.tScene2 {
                drawScene1(ctx, W: W, H: H, t: t, cfg: cfg)
            } else if t < cfg.tScene3 {
                drawScene2(ctx, W: W, H: H, t: t, cfg: cfg)
            } else if t < cfg.tScene4 {
                drawScene3(ctx, W: W, H: H, t: t, cfg: cfg)
            } else if t < cfg.tScene5 {
                drawScene4(ctx, W: W, H: H, t: t, cfg: cfg)
            } else {
                drawScene5(ctx, W: W, H: H, t: t, duration: totalDuration, cfg: cfg)
            }

            // Anamorphic light-leak whip transition between scenes
            drawAnamorphicTransition(ctx, W: W, H: H, t: t, cutTimes: cutTimes)

            // Dynamic Agency Reels Subtitles (if enabled)
            if includeSubtitles {
                drawReelsSubtitle(ctx, W: W, t: t, cues: cues)
            }

            // Ultra-thin subtle top playback progress line (3px)
            ctx.setFillColor(rgba(0xFFFFFF, 0.18))
            ctx.fill(CGRect(x: 44, y: H - 36, width: W - 88, height: 4))
            ctx.setFillColor(rgba(0x10B981, 0.95))
            ctx.fill(CGRect(x: 44, y: H - 36, width: (W - 88) * CGFloat(t / totalDuration), height: 4))

            // Subtle 35mm film grain overlay (tiled with slight frame jitter)
            ctx.saveGState()
            let gx = CGFloat((f * 37) % 128) - 128
            let gy = CGFloat((f * 53) % 128) - 128
            ctx.draw(grainTile, in: CGRect(x: gx, y: gy, width: 256, height: 256), byTiling: true)
            ctx.restoreGState()
        }
        CVPixelBufferUnlockBaseAddress(pb, [])

        // Save key director QA contact-sheet frames + main hero thumbnail (only on first pass)
        if let thURL = thumbURL {
            let qaTimes: [(Int, Double, String)] = [
                (1, 4.3, "qa_frame_01_pain.png"),
                (2, cfg.tScene2 + 2.2, "qa_frame_02_transform.png"),
                (3, cfg.chimeTime + 0.65, "qa_frame_03_iphone_chat.png"),
                (4, cfg.tScene4 + 2.5, "qa_frame_04_brand_reveal.png"),
                (5, cfg.tScene5 + 2.2, "qa_frame_05_cta.png"),
            ]
            for (tag, qt, fname) in qaTimes where !savedPreviewShots.contains(tag) && abs(t - qt) < 0.04 {
                savedPreviewShots.insert(tag)
                if let cg = ciCtx.createCGImage(CIImage(cvPixelBuffer: pb), from: CGRect(x: 0, y: 0, width: width, height: height)) {
                    savePNG(cg, to: thumbsDir.appendingPathComponent(fname))
                    if tag == 4 && !savedThumb {
                        savePNG(cg, to: thURL)
                        savedThumb = true
                    }
                }
            }
        }

        adaptor.append(pb, withPresentationTime: CMTime(value: CMTimeValue(f), timescale: fps))
    }

    input.markAsFinished()
    let fSem = DispatchSemaphore(value: 0)
    writer.finishWriting { fSem.signal() }
    fSem.wait()

    // Mux 30fps H.264 video + 48kHz Stereo Mastered Audio (Voice + Music + SFX) -> MP4
    let comp = AVMutableComposition()
    let vAsset = AVURLAsset(url: tempURL)
    guard let sv = vAsset.tracks(withMediaType: .video).first,
          let dv = comp.addMutableTrack(withMediaType: .video, preferredTrackID: kCMPersistentTrackID_Invalid) else {
        throw NSError(domain: "AfterEffectsStudio", code: 1)
    }
    try dv.insertTimeRange(CMTimeRange(start: .zero, duration: vAsset.duration), of: sv, at: .zero)

    if let sa = audioAsset.tracks(withMediaType: .audio).first,
       let da = comp.addMutableTrack(withMediaType: .audio, preferredTrackID: kCMPersistentTrackID_Invalid) {
        let minDur = CMTimeMinimum(vAsset.duration, audioAsset.duration)
        try da.insertTimeRange(CMTimeRange(start: .zero, duration: minDur), of: sa, at: .zero)
    }

    guard let exp = AVAssetExportSession(asset: comp, presetName: AVAssetExportPresetHighestQuality) else {
        throw NSError(domain: "AfterEffectsStudio", code: 2)
    }
    exp.outputURL = outURL
    exp.outputFileType = .mp4
    exp.shouldOptimizeForNetworkUse = true
    let eSem = DispatchSemaphore(value: 0)
    exp.exportAsynchronously { eSem.signal() }
    eSem.wait()
    try? fm.removeItem(at: tempURL)
    if exp.status != .completed {
        throw exp.error ?? NSError(domain: "AfterEffectsStudio", code: 3)
    }
    print("[FARES AE STUDIO] Exported 30fps Cinema MP4: \(outURL.lastPathComponent) (\(String(format: "%.1f", totalDuration))s)")
}

let maleCfg = TimelineConfig(
    name: "male",
    audioURL: audioDir.appendingPathComponent("master_male_48k_stereo.wav"),
    srtURL: srtDir.appendingPathComponent("male.srt"),
    outSubtitled: rendersDir.appendingPathComponent("power_to_tech_promo_male_subtitled.mp4"),
    outClean: rendersDir.appendingPathComponent("power_to_tech_promo_male_clean.mp4"),
    thumbURL: thumbsDir.appendingPathComponent("promo_thumbnail.png"),
    tScene2: 6.15, tScene3: 11.15, tScene4: 17.55, tScene5: 23.75,
    popTimes: [0.95, 1.95, 3.05, 4.15],
    chimeTime: 16.05
)

let femaleCfg = TimelineConfig(
    name: "female",
    audioURL: audioDir.appendingPathComponent("master_female_48k_stereo.wav"),
    srtURL: srtDir.appendingPathComponent("female.srt"),
    outSubtitled: rendersDir.appendingPathComponent("power_to_tech_promo_female_subtitled.mp4"),
    outClean: rendersDir.appendingPathComponent("power_to_tech_promo_female_clean.mp4"),
    thumbURL: nil,
    tScene2: 6.75, tScene3: 11.95, tScene4: 19.35, tScene5: 26.05,
    popTimes: [1.00, 2.10, 3.20, 4.40],
    chimeTime: 17.55
)

do {
    try renderProCommercial(cfg: maleCfg, includeSubtitles: true, outURL: maleCfg.outSubtitled, thumbURL: maleCfg.thumbURL)
    try renderProCommercial(cfg: maleCfg, includeSubtitles: false, outURL: maleCfg.outClean, thumbURL: nil)
    try renderProCommercial(cfg: femaleCfg, includeSubtitles: true, outURL: femaleCfg.outSubtitled, thumbURL: nil)
    try renderProCommercial(cfg: femaleCfg, includeSubtitles: false, outURL: femaleCfg.outClean, thumbURL: nil)
    print("[FARES AE STUDIO] ALL 4 COMMERCIAL-GRADE 30FPS MP4 CUTS + 5 DIRECTOR QA FRAMES COMPLETE!")
} catch {
    fputs("[AE STUDIO ERROR] \(error)\n", stderr)
    exit(1)
}

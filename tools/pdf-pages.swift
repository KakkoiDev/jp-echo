import PDFKit
import AppKit
// pdf-pages <in.pdf> <outdir> [scale]: every page of a PDF to PNG (PDFKit, macOS). Used by tools/official-papers.mjs.
let a = CommandLine.arguments
guard let doc = PDFDocument(url: URL(fileURLWithPath: a[1])) else { exit(1) }
let scale = a.count > 3 ? Double(a[3])! : 2.0
for i in 0..<doc.pageCount {
  let p = doc.page(at: i)!, r = p.bounds(for: .mediaBox)
  let w = Int(r.width * scale), h = Int(r.height * scale)
  let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: w, pixelsHigh: h, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
  NSGraphicsContext.saveGraphicsState(); NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
  let c = NSGraphicsContext.current!.cgContext
  c.setFillColor(NSColor.white.cgColor); c.fill(CGRect(x: 0, y: 0, width: w, height: h)); c.scaleBy(x: scale, y: scale)
  p.draw(with: .mediaBox, to: c); NSGraphicsContext.restoreGraphicsState()
  try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: a[2] + "/p" + String(format: "%02d", i + 1) + ".png"))
}
print(doc.pageCount)

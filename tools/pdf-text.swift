import PDFKit
// pdf-text <in.pdf>: the PDF's text layer, page by page, separated by form feeds (PDFKit, macOS). tools/reading-texts.mjs.
guard CommandLine.arguments.count > 1, let doc = PDFDocument(url: URL(fileURLWithPath: CommandLine.arguments[1])) else { exit(1) }
for i in 0..<doc.pageCount { print(doc.page(at: i)?.string ?? "", terminator: "\u{0C}") }

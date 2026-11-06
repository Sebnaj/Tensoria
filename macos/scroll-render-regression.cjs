// Structural regression guards. Native trackpad/SwiftUI profiling requires macOS.
const fs = require('fs');
const assert = require('assert');
const src = fs.readFileSync(__dirname + '/TensorWorksheetMac/TensorWorksheetMacApp.swift', 'utf8');
assert(src.includes('private final class MathCanvasView: NSView'), 'MathCanvasView missing');
assert(src.includes('private struct NativeMathView: NSViewRepresentable'), 'Math output must use one AppKit view');
assert(!src.includes('private struct MathSequenceView: View'), 'Nested SwiftUI token renderer reintroduced');
assert(!src.includes('private struct MathAtomView: View'), 'Nested SwiftUI atom renderer reintroduced');
assert(src.includes('cache.totalCostLimit = 12 * 1024 * 1024'), 'Render cache must be bounded');
assert(src.includes('height: min(460, max(32, drawing.size.height + 12))'), 'Output viewport must be capped');
assert(src.includes('if context.coordinator.appliedStyle != style'), 'Editor style should be applied only when changed');
assert(!src.includes('.focused($focusedCell'), 'Undefined focus reference reintroduced');
assert(src.includes('private func worksheetCell(index: Int, cell: CalculationCell, documentID: UUID)'), 'Document-isolated editors removed');
console.log('PASS scroll renderer uses one bounded AppKit drawing surface, stable viewport and avoids per-update highlighting');

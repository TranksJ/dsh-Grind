/**
 * 用这台 Mac 自带的本事看图：把拍歪的照片拉正、去掉阴影；模型用不了时，认出扫描页上的字。
 *
 * - 用的是系统的 Vision 和 Core Image，由系统自带的 `osascript` 去叫。全在本机做：不联网，不花钱，图片不离开这台电脑。
 * - 别的系统上没有，`ready()` 说没有。认字平常请学习者自己的模型（`seer.ts`），哪种电脑都一样，不靠这里。
 * - 两段脚本都写死在这里，文件路径当参数传进去，不拼进脚本。文件是别处来的，读坏了只坏那一个进程。
 */
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
const TOOL = '/usr/bin/osascript';
const TIMEOUT_MS = 90_000;
const MOST_OUTPUT = 32 * 1024 * 1024;
/** 参数：PDF、第几页、第几页…。一页一行 JSON。每个字在哪系统都知道，一行按汉字和字母数字分成几截，圈字才圈得准。 */
const READ = String.raw `
ObjC.import('Vision'); ObjC.import('Quartz'); ObjC.import('AppKit')
function run(argv) {
  const doc = $.PDFDocument.alloc.initWithURL($.NSURL.fileURLWithPath(argv[0]))
  const out = $.NSFileHandle.fileHandleWithStandardOutput
  const round = (v) => Math.round(v * 1e4) / 1e4
  const han = (ch) => /[\u2e80-\u9fff\uf900-\ufaff\uff00-\uff60\u3000-\u303f\u2018-\u201d\u2014\u2026]/.test(ch)
  const runsOf = (best, text, x, w) => {
    const runs = []
    let end = x
    for (let i = 0; i < text.length; i += 1) {
      const found = best.boundingBoxForRangeError($.NSMakeRange(i, 1), Ref())
      const box = found.isNil() ? null : found.boundingBox
      const [from, to] = box && box.size.width > 0 ? [box.origin.x, box.origin.x + box.size.width] : [end, end]
      const last = runs[runs.length - 1]
      if (last && (text[i] === ' ' || last.han === han(text[i]))) { last.text += text[i]; last.to = Math.max(last.to, to) } else runs.push({ han: han(text[i]), text: text[i], from, to })
      end = Math.max(end, to)
    }
    return runs.length > 0 && runs.every((one) => one.to > one.from) ? runs.map((one) => [round(one.from), round(one.to - one.from), one.text]) : [[round(x), round(w), text]]
  }
  for (const no of argv.slice(1).map(Number)) {
    const lines = []
    try {
      const page = doc.pageAtIndex(no - 1)
      const box = page.boundsForBox($.kPDFDisplayBoxCropBox).size
      const [w, h] = page.rotation % 180 === 0 ? [box.width, box.height] : [box.height, box.width]
      const wide = w > h ? 2300 : 1700
      const picture = page.thumbnailOfSizeForBox($.NSMakeSize(wide, wide * h / w), $.kPDFDisplayBoxCropBox)
      const request = $.VNRecognizeTextRequest.alloc.init
      request.recognitionLevel = 0
      request.usesLanguageCorrection = true
      request.recognitionLanguages = $(['zh-Hans', 'en-US'])
      $.VNImageRequestHandler.alloc.initWithDataOptions(picture.TIFFRepresentation, $({})).performRequestsError($([request]), Ref())
      const list = request.results
      for (let i = 0; i < list.count; i += 1) {
        const one = list.objectAtIndex(i)
        const { origin, size } = one.boundingBox
        const best = one.topCandidates(1).objectAtIndex(0)
        lines.push({ y: round(1 - origin.y - size.height), h: round(size.height), runs: runsOf(best, ObjC.unwrap(best.string), origin.x, size.width) })
      }
    } catch (error) { /* 这一页认不了，下一页接着认 */ }
    out.writeData($(JSON.stringify([no, lines]) + '\n').dataUsingEncoding($.NSUTF8StringEncoding))
  }
}`;
/**
 * 参数：写到哪、照片、照片…。
 * 找得到纸的四个角就拉正；横着、倒着、斜着拍的，看字朝哪边再转正。是纸就去掉阴影变白，黑板那样深色的不动。
 */
const PHOTOS = String.raw `
ObjC.import('Vision'); ObjC.import('CoreImage'); ObjC.import('Quartz'); ObjC.import('AppKit')
const LONGEST = 2600
function filter(name, values) {
  const one = $.CIFilter.filterWithName(name)
  if (!one || one.isNil()) return null
  for (const key of Object.keys(values)) one.setValueForKey(values[key], key)
  return one.valueForKey('outputImage')
}
function paperIn(image) {
  try {
    const request = $.VNDetectDocumentSegmentationRequest.alloc.init
    $.VNImageRequestHandler.alloc.initWithCIImageOptions(image, $({})).performRequestsError($([request]), Ref())
    if (!request.results || request.results.isNil() || request.results.count === 0) return null
    const found = request.results.objectAtIndex(0)
    const corners = [found.topLeft, found.topRight, found.bottomRight, found.bottomLeft]
    const area = Math.abs(corners.reduce((sum, a, i) => { const b = corners[(i + 1) % 4]; return sum + a.x * b.y - b.x * a.y }, 0)) / 2
    return found.confidence > 0.7 && area > 0.2 ? corners : null
  } catch (error) { return null }
}
/** 字往哪边歪了多少，逆时针为正。每一行从头到尾连成一条线，长的说了算。 */
function leaning(image) {
  const { origin, size } = image.extent
  const scale = Math.min(1, 1500 / Math.max(size.width, size.height))
  const small = image.imageByApplyingTransform($.CGAffineTransformMakeTranslation(-origin.x, -origin.y)).imageByApplyingTransform($.CGAffineTransformMakeScale(scale, scale))
  const request = $.VNRecognizeTextRequest.alloc.init
  request.recognitionLevel = 0
  request.recognitionLanguages = $(['zh-Hans', 'en-US'])
  $.VNImageRequestHandler.alloc.initWithCIImageOptions(small, $({})).performRequestsError($([request]), Ref())
  let [right, up] = [0, 0]
  for (let i = 0; i < Number(request.results.count); i += 1) {
    const { topLeft, topRight } = request.results.objectAtIndex(i)
    right += (topRight.x - topLeft.x) * size.width
    up += (topRight.y - topLeft.y) * size.height
  }
  return { lean: Math.hypot(right, up) < 1 ? 0 : Math.atan2(up, right), rows: Number(request.results.count) }
}
function straight(path) {
  const options = $.NSMutableDictionary.alloc.init
  options.setObjectForKey($.NSNumber.numberWithBool(true), $.kCIImageApplyOrientationProperty)
  let image = $.CIImage.imageWithContentsOfURLOptions($.NSURL.fileURLWithPath(path), options)
  if (!image || image.isNil()) throw new Error('cannot open')
  const { width, height } = image.extent.size
  const corners = paperIn(image)
  let paper = Boolean(corners)
  if (corners) {
    const at = (p) => $.CIVector.vectorWithXY(p.x * width, p.y * height)
    const flat = filter('CIPerspectiveCorrection', { inputImage: image, inputTopLeft: at(corners[0]), inputTopRight: at(corners[1]), inputBottomRight: at(corners[2]), inputBottomLeft: at(corners[3]) })
    if (flat) {
      const { origin, size } = flat.extent
      const edge = size.width * 0.006
      image = flat.imageByCroppingToRect($.CGRectMake(origin.x + edge, origin.y + edge, size.width - edge * 2, size.height - edge * 2))
    }
  }
  const { lean, rows } = leaning(image)
  // 书页占满整个画面，找不到四个角：亮的、有好几行字的，就当是纸
  if (!paper && rows >= 6) {
    const mean = filter('CIAreaAverage', { inputImage: image, inputExtent: $.CIVector.vectorWithCGRect(image.extent) })
    paper = mean !== null && $.NSBitmapImageRep.alloc.initWithCIImage(mean).colorAtXY(0, 0).greenComponent > 0.45
  }
  if (paper) image = filter('CIDocumentEnhancer', { inputImage: image, inputAmount: 1 }) || image
  // 纸已经拉正了，差的那一点点不算，只转几个直角；没拉准的，歪多少转多少
  const square = Math.round(lean / (Math.PI / 2)) * (Math.PI / 2)
  const turn = corners && Math.abs(lean - square) < 0.012 ? square : lean
  if (Math.abs(turn) > 0.005) {
    const turned = image.imageByApplyingTransform($.CGAffineTransformMakeRotation(-turn))
    image = turned.imageByCompositingOverImage($.CIImage.imageWithColor($.CIColor.whiteColor).imageByCroppingToRect(turned.extent))
  }
  const { origin, size } = image.extent
  const scale = Math.min(1, LONGEST / Math.max(size.width, size.height))
  return image.imageByApplyingTransform($.CGAffineTransformMakeTranslation(-origin.x, -origin.y)).imageByApplyingTransform($.CGAffineTransformMakeScale(scale, scale))
}
function run(argv) {
  const context = $.CIContext.context
  const space = $.CGColorSpaceCreateWithName($.kCGColorSpaceSRGB)
  const doc = $.PDFDocument.alloc.init
  for (const path of argv.slice(1)) {
    const jpeg = context.JPEGRepresentationOfImageColorSpaceOptions(straight(path), space, $({}))
    doc.insertPageAtIndex($.PDFPage.alloc.initWithImage($.NSImage.alloc.initWithData(jpeg)), doc.pageCount)
  }
  // 系统给的整数有时是字串
  if (Number(doc.pageCount) !== argv.length - 1 || !doc.writeToFile(argv[0])) throw new Error('cannot write')
}`;
const ask = (script, args) => new Promise((resolve, reject) => {
    execFile(TOOL, ['-l', 'JavaScript', '-e', script, ...args], { timeout: TIMEOUT_MS, maxBuffer: MOST_OUTPUT, encoding: 'utf8' }, (error, out) => { if (error)
        reject(new Error('eyes failed'));
    else
        resolve(out); });
});
const isLine = (one) => { const { y, h, runs } = (one ?? {}); return Number.isFinite(y) && Number.isFinite(h) && Array.isArray(runs) && runs.every(([x, w, text]) => Number.isFinite(x) && Number.isFinite(w) && typeof text === 'string'); };
export function macEyes() {
    return {
        ready: () => process.platform === 'darwin' && existsSync(TOOL),
        read: async (pdf, pages) => new Map((await ask(READ, [pdf, ...pages.map(String)])).split('\n').flatMap((line) => {
            try {
                const [no, list] = JSON.parse(line);
                return [[no, list.filter(isLine)]];
            }
            catch {
                return [];
            }
        })),
        photos: async (files, pdf) => { await ask(PHOTOS, [pdf, ...files]); },
    };
}
export const noEyes = { ready: () => false, read: async () => new Map(), photos: async () => { throw new Error('unavailable'); } };
//# sourceMappingURL=eyes.js.map
/**
 * 画中学学科封面：每张 880×550（8:5），平涂矢量风，输出 webp 到 `src/client/ui/art/`。
 * 运行：`node tools/art/covers.mjs`；加 `--preview <目录>` 会同时导出 PNG 和一张拼图，方便挑毛病。
 * 改图后记得看 `tests/art.test.tsx`：所有 webp 都要被 cover.tsx / things.tsx 用到，总大小不超过 2.6 MB。
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { createCanvas, loadImage } from '@napi-rs/canvas'

const W = 880
const H = 550
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../../src/client/ui/art')

/** 四角淡圆，给纯渐变底加一点层次。 */
const corners = (tone = '#ffffff') => `<circle cx="-10" cy="570" r="190" fill="${tone}" opacity=".18"/><circle cx="890" cy="-10" r="150" fill="${tone}" opacity=".14"/>`

/** 四角小星。 */
const sparkle = (x, y, s = 1, fill = '#ffffff', opacity = 0.75) =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -13 Q2.5 -2.5 13 0 Q2.5 2.5 0 13 Q-2.5 2.5 -13 0 Q-2.5 -2.5 0 -13Z" fill="${fill}" opacity="${opacity}"/>`

const starPoints = (cx, cy, outer, inner, points = 5, rotation = -90) => {
  const out = []
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner
    const a = ((rotation + (i * 180) / points) * Math.PI) / 180
    out.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`)
  }
  return out.join(' ')
}

const gridPath = (x, y, w, h, step) => {
  const parts = []
  for (let gx = x + step; gx < x + w; gx += step) parts.push(`M ${gx} ${y} L ${gx} ${y + h}`)
  for (let gy = y + step; gy < y + h; gy += step) parts.push(`M ${x} ${gy} L ${x + w} ${gy}`)
  return parts.join(' ')
}

const page = (a, b, defs, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>
${defs}
</defs>
<rect width="${W}" height="${H}" fill="url(#bg)"/>
${corners()}
${body}
</svg>`

/* ------------------------------- 语文 ------------------------------- */
const chinese = page('#fff2e8', '#ffd5ba', `
  <linearGradient id="paper" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffdf7"/><stop offset="1" stop-color="#fff1dc"/></linearGradient>
  <linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bf6a47"/><stop offset="1" stop-color="#8a422b"/></linearGradient>
`, `
  <circle cx="450" cy="285" r="218" fill="#ffffff" opacity=".5"/>
  <g opacity=".65" transform="translate(-600 40)">
    <path d="M 690 66 C 730 96 752 138 754 184 C 720 148 700 112 690 66 Z" fill="#7fb57a"/>
    <path d="M 722 94 C 772 100 806 126 826 160 C 786 154 750 138 722 94 Z" fill="#94c48c"/>
    <path d="M 702 52 C 716 94 712 138 694 178 C 678 138 680 94 702 52 Z" fill="#6aa268"/>
  </g>
  <rect x="178" y="266" width="540" height="180" rx="14" fill="#a94c31" opacity=".18"/>
  <rect x="170" y="250" width="540" height="180" rx="14" fill="url(#paper)"/>
  <rect x="182" y="262" width="516" height="156" rx="8" fill="none" stroke="#dcb88d" stroke-width="3"/>
  <rect x="140" y="228" width="40" height="224" rx="20" fill="url(#wood)"/>
  <rect x="700" y="228" width="40" height="224" rx="20" fill="url(#wood)"/>
  <rect x="148" y="238" width="8" height="204" rx="4" fill="#e5a072" opacity=".55"/>
  <rect x="708" y="238" width="8" height="204" rx="4" fill="#e5a072" opacity=".55"/>
  <circle cx="160" cy="228" r="20" fill="#e8a478"/><circle cx="160" cy="452" r="20" fill="#e8a478"/>
  <circle cx="720" cy="228" r="20" fill="#e8a478"/><circle cx="720" cy="452" r="20" fill="#e8a478"/>
  <text x="322" y="378" font-family="KaiTi, STKaiti, 'Microsoft YaHei', 'PingFang SC', sans-serif" font-size="136" font-weight="700" fill="#33241e" text-anchor="middle">文</text>
  <g transform="translate(535 336) rotate(-4)">
    <rect x="-38" y="-38" width="76" height="76" rx="10" fill="#d9503f"/>
    <rect x="-30" y="-30" width="60" height="60" rx="6" fill="none" stroke="#fff5e8" stroke-width="3" opacity=".8"/>
    <text x="0" y="15" font-family="KaiTi, STKaiti, 'Microsoft YaHei', sans-serif" font-size="44" font-weight="700" fill="#fff7ee" text-anchor="middle">语</text>
  </g>
  <circle cx="612" cy="340" r="6" fill="#33241e" opacity=".5"/>
  <circle cx="584" cy="352" r="3.5" fill="#33241e" opacity=".45"/>
  <g transform="translate(712 150) rotate(35)">
    <rect x="-16" y="-175" width="32" height="252" rx="16" fill="#c07a4b"/>
    <rect x="-16" y="-58" width="32" height="12" fill="#a05f36" opacity=".8"/>
    <rect x="-18" y="74" width="36" height="44" rx="8" fill="#e0a546"/>
    <path d="M -24 118 C -26 152 -12 180 0 202 C 12 180 26 152 24 118 Z" fill="#2c2420"/>
    <path d="M -13 145 C -11 168 -5 184 0 196 C 5 184 11 168 13 145 Z" fill="#4a3c35"/>
  </g>
  ${sparkle(152, 58, 1.1, '#ffffff', 0.85)}
  ${sparkle(760, 452, 0.9, '#ffffff', 0.7)}
  ${sparkle(96, 330, 0.7, '#ffffff', 0.65)}
`)

/* ------------------------------- 数学 ------------------------------- */
const rulerTicks = (() => {
  const parts = []
  for (let x = -140; x <= 140; x += 16) {
    const len = Math.abs(x) % 32 === 0 ? 22 : 12
    parts.push(`M ${x} -22 L ${x} ${-22 + len}`)
  }
  return parts.join(' ')
})()
const math = page('#fff8e2', '#ffe1a0', `
  <clipPath id="sheetClip"><rect x="190" y="95" width="500" height="370" rx="28"/></clipPath>
`, `
  <g transform="rotate(-3 440 285)">
    <rect x="200" y="109" width="500" height="370" rx="28" fill="#c98f35" opacity=".24"/>
    <rect x="190" y="95" width="500" height="370" rx="28" fill="#fffdf8"/>
    <g clip-path="url(#sheetClip)">
      <path d="${gridPath(190, 95, 500, 370, 42)}" stroke="#d9e5ff" stroke-width="2" fill="none"/>
    </g>
    <path d="M 280 420 L 652 420" stroke="#24406e" stroke-width="6" stroke-linecap="round"/>
    <path d="M 280 420 L 280 134" stroke="#24406e" stroke-width="6" stroke-linecap="round"/>
    <polygon points="654,420 632,410 632,430" fill="#24406e"/>
    <polygon points="280,130 270,152 290,152" fill="#24406e"/>
    <path d="M 300 235 Q 455 485 610 235" stroke="#2f61d0" stroke-width="12" fill="none" stroke-linecap="round"/>
    <circle cx="455" cy="360" r="10" fill="#ee7a4f" stroke="#fffdf8" stroke-width="4"/>
    <circle cx="325" cy="190" r="48" fill="#f6b73c"/>
    <circle cx="310" cy="175" r="14" fill="#ffe4a3" opacity=".8"/>
    <polygon points="590,108 668,228 512,228" fill="#ee7a4f" stroke="#ee7a4f" stroke-width="12" stroke-linejoin="round"/>
    <text x="612" y="394" font-family="Georgia, 'Times New Roman', serif" font-size="78" font-weight="700" fill="#24406e" opacity=".85" text-anchor="middle">π</text>
  </g>
  <g transform="translate(350 506) rotate(-7)">
    <rect x="-160" y="-22" width="320" height="44" rx="10" fill="#fff6d6" stroke="#cc993f" stroke-width="4"/>
    <path d="${rulerTicks}" stroke="#8a5a1e" stroke-width="2.5" fill="none"/>
  </g>
  ${sparkle(140, 150, 1.1, '#ffffff', 0.85)}
  ${sparkle(760, 330, 0.9, '#ffffff', 0.75)}
  ${sparkle(560, 505, 0.7, '#ffffff', 0.65)}
`)

/* ------------------------------- 英语 ------------------------------- */
const english = page('#eaf4ff', '#c2dbff', '', `
  <g fill="#ffffff" opacity=".45">
    <ellipse cx="735" cy="118" rx="82" ry="34"/><ellipse cx="685" cy="134" rx="60" ry="28"/>
    <ellipse cx="118" cy="96" rx="62" ry="26"/><ellipse cx="160" cy="108" rx="44" ry="20"/>
  </g>
  <circle cx="410" cy="276" r="220" fill="#ffffff" opacity=".4"/>
  <rect x="192" y="166" width="420" height="260" rx="76" fill="#5d8fe0" opacity=".2"/>
  <path d="M 250 400 L 238 466 L 345 405 Z" fill="#ffffff"/>
  <rect x="180" y="150" width="420" height="260" rx="76" fill="#ffffff"/>
  <text x="390" y="328" font-family="'Arial Rounded MT Bold', 'Segoe UI', Arial, sans-serif" font-size="140" font-weight="700" text-anchor="middle" letter-spacing="4">
    <tspan fill="#2f61d0">A</tspan><tspan fill="#f07055">B</tspan><tspan fill="#e8a72e">C</tspan>
  </text>
  <g transform="translate(612 205) rotate(5)">
    <path d="M 42 100 L 24 156 L 90 110 Z" fill="#ffd166"/>
    <rect x="0" y="0" width="180" height="118" rx="46" fill="#ffd166"/>
    <text x="90" y="78" font-family="'Arial Rounded MT Bold', 'Segoe UI', Arial, sans-serif" font-size="56" font-weight="700" fill="#2d3f73" text-anchor="middle">Hi!</text>
  </g>
  <text x="118" y="236" transform="rotate(-14 118 236)" font-family="'Arial Rounded MT Bold', 'Segoe UI', Arial, sans-serif" font-size="64" font-weight="700" fill="#3c7be0" opacity=".85" text-anchor="middle">a</text>
  <text x="128" y="378" transform="rotate(10 128 378)" font-family="'Arial Rounded MT Bold', 'Segoe UI', Arial, sans-serif" font-size="60" font-weight="700" fill="#f07055" opacity=".85" text-anchor="middle">?</text>
  <g transform="translate(610 455) rotate(-20)">
    <path d="M -150 0 L -118 -18 L -118 18 Z" fill="#f4d3a3"/>
    <path d="M -150 0 L -134 -8 L -134 8 Z" fill="#2d3f73"/>
    <rect x="-118" y="-18" width="198" height="36" fill="#f2b23c"/>
    <rect x="-118" y="-18" width="198" height="12" fill="#ffd37a" opacity=".8"/>
    <rect x="80" y="-18" width="14" height="36" fill="#cdd7ea"/>
    <path d="M 94 -18 L 108 -18 Q 116 -18 116 -10 L 116 10 Q 116 18 108 18 L 94 18 Z" fill="#ff8a6b"/>
  </g>
  ${sparkle(172, 456, 1, '#ffffff', 0.85)}
  ${sparkle(760, 380, 0.9, '#ffffff', 0.8)}
  ${sparkle(545, 84, 0.8, '#ffffff', 0.7)}
`)

/* ------------------------------- 物理 ------------------------------- */
const orbitElectrons = (() => {
  const orbits = [[0, 150, 60], [60, 150, 60], [-60, 150, 60]]
  const items = []
  const angles = [[18, 198], [78, 258], [138, 318]]
  const colors = ['#ffcb47', '#7ad7f5']
  orbits.forEach(([rot, rx, ry], i) => {
    angles[i].forEach((t, j) => {
      const a = (t * Math.PI) / 180
      const r = (rot * Math.PI) / 180
      const x = rx * Math.cos(a)
      const y = ry * Math.sin(a)
      const px = 440 + x * Math.cos(r) - y * Math.sin(r)
      const py = 285 + x * Math.sin(r) + y * Math.cos(r)
      items.push(`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="19" fill="${colors[j]}" opacity=".22"/><circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="11" fill="${colors[j]}"/>`)
    })
  })
  return items.join('')
})()
const physics = page('#eaeefb', '#c4d1f2', `
  <radialGradient id="orb" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#3d4a8f"/><stop offset="1" stop-color="#242c61"/></radialGradient>
  <clipPath id="atomClip"><circle cx="440" cy="285" r="200"/></clipPath>
`, `
  <circle cx="440" cy="285" r="222" fill="none" stroke="#ffffff" stroke-width="10" opacity=".5"/>
  <circle cx="440" cy="285" r="205" fill="url(#orb)"/>
  <g clip-path="url(#atomClip)">
    <ellipse cx="440" cy="285" rx="150" ry="60" fill="none" stroke="#8fb4ff" stroke-width="6" opacity=".85"/>
    <ellipse cx="440" cy="285" rx="150" ry="60" fill="none" stroke="#8fb4ff" stroke-width="6" opacity=".85" transform="rotate(60 440 285)"/>
    <ellipse cx="440" cy="285" rx="150" ry="60" fill="none" stroke="#8fb4ff" stroke-width="6" opacity=".85" transform="rotate(-60 440 285)"/>
    ${orbitElectrons}
  </g>
  <circle cx="440" cy="285" r="42" fill="#ffcb47"/>
  <circle cx="440" cy="285" r="26" fill="#ffe49a" opacity=".6"/>
  <circle cx="428" cy="270" r="8" fill="#ffffff" opacity=".8"/>
  <g transform="translate(150 128) rotate(-8)">
    <text font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-weight="700" font-size="46" fill="#2c356f" opacity=".85" text-anchor="middle">F = ma</text>
  </g>
  <g transform="translate(700 492) rotate(-6)">
    <text font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-weight="700" font-size="42" fill="#2c356f" opacity=".75" text-anchor="middle">E = mc²</text>
  </g>
  <polygon points="720,55 665,155 705,155 675,240 760,128 718,128 748,55" fill="#ffcb47" stroke="#2c356f" stroke-width="5" stroke-linejoin="round"/>
  ${sparkle(128, 300, 1, '#ffffff', 0.85)}
  ${sparkle(748, 380, 0.9, '#ffffff', 0.8)}
  ${sparkle(250, 70, 0.8, '#ffcb47', 0.9)}
  ${sparkle(600, 505, 0.7, '#ffffff', 0.7)}
`)

/* ------------------------------- 化学 ------------------------------- */
const flask = 'M 398 158 L 398 238 L 332 426 Q 320 450 348 450 L 532 450 Q 560 450 548 426 L 482 238 L 482 158 Z'
const chemistry = page('#e8f6ff', '#bfe6fb', `
  <linearGradient id="liquid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fd0ea"/><stop offset="1" stop-color="#2f8fcf"/></linearGradient>
  <clipPath id="flaskClip"><path d="${flask}"/></clipPath>
  <clipPath id="tubeClip"><rect x="-24" y="-130" width="48" height="230" rx="24"/></clipPath>
`, `
  <circle cx="440" cy="285" r="218" fill="#ffffff" opacity=".55"/>
  <g transform="translate(225 285) rotate(18)">
    <rect x="-24" y="-130" width="48" height="230" rx="24" fill="#f8fdff"/>
    <g clip-path="url(#tubeClip)">
      <path d="M -30 0 Q -12 -12 0 0 T 30 0 L 30 110 L -30 110 Z" fill="#ff9f5a"/>
      <circle cx="0" cy="34" r="8" fill="#ffffff" opacity=".5"/><circle cx="6" cy="62" r="5" fill="#ffffff" opacity=".45"/>
    </g>
    <rect x="-24" y="-130" width="48" height="230" rx="24" fill="none" stroke="#2c7fbf" stroke-width="8"/>
    <rect x="-31" y="-142" width="62" height="20" rx="10" fill="#dff4ff" stroke="#2c7fbf" stroke-width="8"/>
  </g>
  <path d="${flask}" fill="#f8fdff"/>
  <g clip-path="url(#flaskClip)">
    <path d="M 320 348 Q 365 328 410 345 T 500 343 T 590 345 L 590 470 L 320 470 Z" fill="url(#liquid)"/>
    <circle cx="400" cy="395" r="16" fill="#ffffff" opacity=".5"/><circle cx="450" cy="372" r="11" fill="#ffffff" opacity=".5"/>
    <circle cx="490" cy="412" r="9" fill="#ffffff" opacity=".45"/><circle cx="430" cy="430" r="7" fill="#ffffff" opacity=".45"/>
    <circle cx="472" cy="350" r="8" fill="#ffffff" opacity=".45"/><circle cx="430" cy="385" r="5" fill="#ffffff" opacity=".4"/>
    <circle cx="510" cy="380" r="6" fill="#ffffff" opacity=".4"/>
  </g>
  <path d="${flask}" fill="none" stroke="#2c7fbf" stroke-width="8" stroke-linejoin="round"/>
  <rect x="386" y="142" width="108" height="26" rx="13" fill="#dff4ff" stroke="#2c7fbf" stroke-width="8"/>
  <path d="M 414 190 L 414 234" stroke="#ffffff" stroke-width="8" stroke-linecap="round" opacity=".85"/>
  <path d="M 405 274 L 362 395" stroke="#ffffff" stroke-width="10" stroke-linecap="round" opacity=".6"/>
  <circle cx="440" cy="128" r="15" fill="#ffffff" opacity=".8" stroke="#5ec8e8" stroke-width="3"/>
  <circle cx="412" cy="100" r="10" fill="#ffffff" opacity=".8" stroke="#5ec8e8" stroke-width="3"/>
  <circle cx="468" cy="90" r="7" fill="#ffffff" opacity=".8" stroke="#5ec8e8" stroke-width="3"/>
  <circle cx="446" cy="68" r="5" fill="#ffffff" opacity=".8" stroke="#5ec8e8" stroke-width="3"/>
  <g transform="translate(650 200) rotate(10)">
    <path d="M 0 -58 L 0 -102 M 50 29 L 92 54 M -50 29 L -92 54" stroke="#2c7fbf" stroke-width="7" fill="none" stroke-linecap="round"/>
    <polygon points="0,-58 50,-29 50,29 0,58 -50,29 -50,-29" fill="#ffffff" fill-opacity=".82" stroke="#2c7fbf" stroke-width="8" stroke-linejoin="round"/>
    <circle cx="0" cy="-110" r="13" fill="#ff9f5a"/>
    <circle cx="100" cy="60" r="12" fill="#5ec8e8"/>
    <circle cx="-100" cy="60" r="12" fill="#ffd166"/>
  </g>
  ${sparkle(150, 140, 1, '#ffffff', 0.85)}
  ${sparkle(752, 390, 0.9, '#ffffff', 0.75)}
  ${sparkle(560, 90, 0.8, '#ffffff', 0.7)}
`)

/* ------------------------------- 生物 ------------------------------- */
const helixPath = (phase) => {
  const parts = []
  for (let y = 120; y <= 460; y += 6) parts.push(`${y === 120 ? 'M' : 'L'} ${(650 + 32 * Math.sin((y - 120) * 0.046 + phase)).toFixed(1)} ${y}`)
  return parts.join(' ')
}
const helixRungs = (() => {
  const parts = []
  for (let y = 150; y <= 440; y += 36) {
    const x1 = 650 + 32 * Math.sin((y - 120) * 0.046)
    const x2 = 650 + 32 * Math.sin((y - 120) * 0.046 + Math.PI)
    parts.push(`M ${x1.toFixed(1)} ${y} L ${x2.toFixed(1)} ${y}`)
  }
  return parts.join(' ')
})()
const biology = page('#ebf8e6', '#bfe8b8', `
  <linearGradient id="leaf" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#2f8a51"/><stop offset="1" stop-color="#65bd78"/></linearGradient>
`, `
  <circle cx="440" cy="280" r="220" fill="#ffffff" opacity=".5"/>
  <circle cx="650" cy="290" r="108" fill="#ffffff" opacity=".25"/>
  <path d="${helixRungs}" stroke="#ffffff" stroke-width="6" fill="none" stroke-linecap="round" opacity=".55"/>
  <path d="${helixPath(0)}" stroke="#ffffff" stroke-width="10" fill="none" stroke-linecap="round"/>
  <path d="${helixPath(Math.PI)}" stroke="#ffe9a8" stroke-width="10" fill="none" stroke-linecap="round"/>
  <path d="M 253 410 C 253 280 343 160 555 126 C 560 292 470 415 292 421 C 274 421 257 417 253 410 Z" fill="#1c5a38" opacity=".16" transform="translate(9 12)"/>
  <path d="M 245 405 C 245 275 335 155 555 120 C 560 290 470 415 290 415 C 270 415 250 412 245 405 Z" fill="url(#leaf)"/>
  <path d="M 255 400 C 330 320 440 220 548 132" stroke="#eafbe7" stroke-width="6" fill="none" stroke-linecap="round" opacity=".9"/>
  <g stroke="#eafbe7" stroke-width="4" fill="none" stroke-linecap="round" opacity=".75">
    <path d="M 310 342 C 296 318 288 292 286 268"/><path d="M 365 288 C 358 252 356 224 360 200"/>
    <path d="M 425 228 C 425 198 432 172 442 152"/><path d="M 480 178 C 488 156 502 138 518 128"/>
    <path d="M 300 355 C 322 372 344 386 364 394"/><path d="M 350 305 C 384 330 412 348 438 356"/>
    <path d="M 405 255 C 444 278 472 294 492 300"/><path d="M 460 200 C 486 216 510 228 528 234"/>
  </g>
  <g transform="translate(360 474)">
    <path d="M 0 36 C 0 16 -2 2 -4 -12" stroke="#2f8a51" stroke-width="8" fill="none" stroke-linecap="round"/>
    <path d="M -4 -4 C -28 -14 -40 -32 -36 -48 C -18 -44 -4 -28 0 -12 Z" fill="#3ea364"/>
    <path d="M 0 -10 C 22 -22 38 -20 48 -8 C 34 4 14 8 0 -2 Z" fill="#57b56f"/>
  </g>
  ${sparkle(160, 160, 1.1, '#ffffff', 0.85)}
  ${sparkle(790, 210, 0.9, '#ffffff', 0.75)}
  ${sparkle(210, 458, 0.8, '#ffe9a8', 0.85)}
  <circle cx="180" cy="290" r="9" fill="#ffe9a8" opacity=".8"/>
  <circle cx="760" cy="446" r="7" fill="#ffffff" opacity=".7"/>
`)

/* ------------------------------- 历史 ------------------------------- */
const glass = 'M 372 115 C 350 185 398 225 424 255 C 404 285 350 328 372 418 L 508 418 C 530 328 476 285 456 255 C 482 225 530 185 508 115 Z'
const history = page('#fff4de', '#f0d099', `
  <clipPath id="glassClip"><path d="${glass}"/></clipPath>
`, `
  <circle cx="440" cy="285" r="215" fill="#ffffff" opacity=".45"/>
  <path d="M 440 456 C 390 440 330 438 280 452 L 294 506 C 345 492 395 496 440 516 Z" fill="#fffaf0" stroke="#8a5a2b" stroke-width="5" stroke-linejoin="round"/>
  <path d="M 440 456 C 490 440 550 438 600 452 L 586 506 C 535 492 485 496 440 516 Z" fill="#fffaf0" stroke="#8a5a2b" stroke-width="5" stroke-linejoin="round"/>
  <path d="M 440 456 L 440 516" stroke="#8a5a2b" stroke-width="5"/>
  <g stroke="#c9a36a" stroke-width="3.5" stroke-linecap="round" opacity=".75" fill="none">
    <path d="M 315 472 Q 365 475 400 488"/><path d="M 320 488 Q 365 491 395 502"/>
    <path d="M 565 472 Q 515 475 480 488"/><path d="M 560 488 Q 515 491 485 502"/>
  </g>
  <ellipse cx="440" cy="448" rx="124" ry="10" fill="#8a5a2b" opacity=".16"/>
  <path d="${glass}" fill="#fff9ec"/>
  <g clip-path="url(#glassClip)">
    <path d="M 350 110 L 530 110 L 530 152 Q 500 182 458 252 L 422 252 Q 380 182 350 152 Z" fill="#e0a546"/>
    <path d="M 360 430 Q 390 370 440 358 Q 490 370 520 430 Z" fill="#d6953a"/>
    <rect x="436" y="250" width="8" height="112" rx="4" fill="#e0a546"/>
    <circle cx="420" cy="300" r="3" fill="#f2c46a"/><circle cx="464" cy="332" r="2.5" fill="#f2c46a"/>
  </g>
  <path d="${glass}" fill="none" stroke="#6b4423" stroke-width="7" stroke-linejoin="round"/>
  <path d="M 384 142 C 372 180 388 216 404 236" stroke="#ffffff" stroke-width="7" fill="none" stroke-linecap="round" opacity=".75"/>
  <rect x="330" y="85" width="220" height="30" rx="14" fill="#8a5a2b"/>
  <rect x="342" y="91" width="196" height="8" rx="4" fill="#b07a44"/>
  <rect x="330" y="418" width="220" height="30" rx="14" fill="#8a5a2b"/>
  <rect x="342" y="424" width="196" height="8" rx="4" fill="#b07a44"/>
  <g transform="translate(190 190)">
    <circle r="38" fill="#ffffff" opacity=".55" stroke="#c79634" stroke-width="4"/>
    <path d="M 0 -24 L 7 -7 L 24 0 L 7 7 L 0 24 L -7 7 L -24 0 L -7 -7 Z" fill="#e0a546"/>
  </g>
  ${sparkle(720, 120, 1, '#ffffff', 0.85)}
  ${sparkle(760, 340, 0.9, '#ffffff', 0.75)}
  ${sparkle(150, 400, 0.8, '#ffe9a8', 0.85)}
`)

/* ------------------------------- 地理 ------------------------------- */
const geography = page('#e8f7f2', '#bae6d5', `
  <linearGradient id="ocean" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6cb7ea"/><stop offset="1" stop-color="#2f7fc1"/></linearGradient>
  <clipPath id="globeClip"><circle cx="420" cy="290" r="160"/></clipPath>
`, `
  <circle cx="440" cy="285" r="220" fill="#ffffff" opacity=".5"/>
  <ellipse cx="425" cy="468" rx="150" ry="24" fill="#1d6b62" opacity=".16"/>
  <circle cx="420" cy="290" r="160" fill="url(#ocean)"/>
  <g clip-path="url(#globeClip)">
    <path d="M 322 205 C 350 176 420 172 445 198 C 462 218 438 250 400 256 C 366 261 328 240 322 205 Z" fill="#5bbd72"/>
    <path d="M 455 300 C 492 278 548 292 570 326 C 588 356 554 390 512 380 C 474 371 438 336 455 300 Z" fill="#4cae67"/>
    <ellipse cx="305" cy="342" rx="26" ry="17" fill="#57b56f"/>
    <ellipse cx="485" cy="192" rx="22" ry="14" fill="#65c27c"/>
    <path d="M 360 196 C 390 186 415 192 428 208 C 410 220 382 218 360 196 Z" fill="#7fd08f" opacity=".65"/>
    <path d="M 500 320 C 530 310 552 322 560 342 C 535 350 510 344 500 320 Z" fill="#7fd08f" opacity=".55"/>
    <g fill="none" stroke="#ffffff" stroke-width="3" opacity=".32">
      <ellipse cx="420" cy="290" rx="160" ry="52"/><ellipse cx="420" cy="290" rx="160" ry="112"/>
      <ellipse cx="420" cy="290" rx="58" ry="160"/><ellipse cx="420" cy="290" rx="112" ry="160"/>
      <line x1="260" y1="290" x2="580" y2="290"/><line x1="420" y1="130" x2="420" y2="450"/>
    </g>
  </g>
  <circle cx="420" cy="290" r="160" fill="none" stroke="#ffffff" stroke-width="7" opacity=".7"/>
  <path d="M 390 306 C 390 306 342 252 342 212 C 342 185 363 164 390 164 C 417 164 438 185 438 212 C 438 252 390 306 390 306 Z" fill="#e87055" stroke="#ffffff" stroke-width="6"/>
  <circle cx="390" cy="212" r="17" fill="#ffffff"/>
  <g transform="translate(685 165)">
    <circle r="58" fill="#ffffff" opacity=".95" stroke="#2f7fc1" stroke-width="5"/>
    <polygon points="${starPoints(0, 0, 31, 8, 4, -45)}" fill="#f4c66a"/>
    <polygon points="${starPoints(0, 0, 46, 10, 4, -90)}" fill="#e87055"/>
    <circle r="10" fill="#2f7fc1"/><circle r="4" fill="#ffffff"/>
  </g>
  <text x="685" y="96" font-family="Georgia, 'Times New Roman', serif" font-size="28" font-weight="700" fill="#14534a" text-anchor="middle">N</text>
  <polygon points="115,500 205,355 295,500" fill="#6dbf95"/>
  <polygon points="205,355 232,398 218,390 205,400 192,390 178,398" fill="#ffffff" opacity=".85"/>
  <polygon points="65,500 155,390 245,500" fill="#3d9270"/>
  <polygon points="155,390 183,424 168,415 155,426 142,415 127,424" fill="#ffffff" opacity=".85"/>
  ${sparkle(140, 150, 1, '#ffffff', 0.85)}
  ${sparkle(790, 360, 0.9, '#ffffff', 0.8)}
  ${sparkle(590, 80, 0.8, '#ffffff', 0.75)}
`)

/* ------------------------------- 政治 ------------------------------- */
const politics = page('#eef0fb', '#cbd3f1', '', `
  <circle cx="440" cy="285" r="218" fill="#ffffff" opacity=".5"/>
  <rect x="432" y="185" width="16" height="198" rx="8" fill="#29346d"/>
  <rect x="380" y="426" width="120" height="14" rx="7" fill="#29346d"/>
  <path d="M 384 400 Q 384 380 404 380 L 476 380 Q 496 380 496 400 L 516 436 L 364 436 Z" fill="#29346d"/>
  <rect x="398" y="392" width="84" height="10" rx="5" fill="#e8b64c" opacity=".9"/>
  <circle cx="440" cy="160" r="16" fill="#e8b64c"/>
  <rect x="424" y="174" width="32" height="12" rx="6" fill="#e8b64c"/>
  <rect x="250" y="196" width="380" height="14" rx="7" fill="#e8b64c"/>
  <circle cx="262" cy="203" r="11" fill="#29346d"/><circle cx="618" cy="203" r="11" fill="#29346d"/>
  <circle cx="440" cy="203" r="16" fill="#29346d"/><circle cx="440" cy="203" r="7" fill="#e8b64c"/>
  <path d="M 268 210 L 218 300 M 268 210 L 318 300" stroke="#c79634" stroke-width="4" fill="none"/>
  <path d="M 196 300 Q 268 370 340 300 Z" fill="#4d6bd8"/>
  <path d="M 214 312 Q 268 352 322 312" stroke="#8ea5ef" stroke-width="5" fill="none" stroke-linecap="round" opacity=".7"/>
  <path d="M 612 210 L 562 300 M 612 210 L 662 300" stroke="#c79634" stroke-width="4" fill="none"/>
  <path d="M 540 300 Q 612 370 684 300 Z" fill="#4d6bd8"/>
  <path d="M 558 312 Q 612 352 666 312" stroke="#8ea5ef" stroke-width="5" fill="none" stroke-linecap="round" opacity=".7"/>
  <path d="M 440 460 C 390 444 336 444 292 458 L 308 516 C 352 504 398 506 440 522 Z" fill="#c94a3b"/>
  <path d="M 440 460 C 490 444 544 444 588 458 L 572 516 C 528 504 482 506 440 522 Z" fill="#c94a3b"/>
  <path d="M 440 466 C 394 451 344 451 302 463 L 317 508 C 356 498 398 500 440 514 Z" fill="#fffaf2"/>
  <path d="M 440 466 C 486 451 536 451 578 463 L 563 508 C 524 498 482 500 440 514 Z" fill="#fffaf2"/>
  <path d="M 440 466 L 440 514" stroke="#c94a3b" stroke-width="5"/>
  <g stroke="#d8c4b0" stroke-width="3" stroke-linecap="round" fill="none">
    <path d="M 320 472 Q 368 474 405 487"/><path d="M 324 486 Q 366 489 398 499"/>
    <path d="M 560 472 Q 512 474 475 487"/><path d="M 556 486 Q 514 489 482 499"/>
  </g>
  <polygon points="${starPoints(690, 130, 44, 18, 5, -90)}" fill="#e8b64c"/>
  <polygon points="${starPoints(690, 130, 22, 9, 5, -90)}" fill="#f6d583" opacity=".8"/>
  ${sparkle(152, 132, 1.1, '#ffffff', 0.85)}
  ${sparkle(770, 360, 0.9, '#ffffff', 0.75)}
  ${sparkle(120, 400, 0.7, '#ffffff', 0.65)}
`)

/* ------------------------------- 信息技术 ------------------------------- */
const wifiArc = (cx, cy, r) =>
  `<path d="M ${(cx - r * 0.707).toFixed(1)} ${(cy - r * 0.707).toFixed(1)} A ${r} ${r} 0 0 1 ${(cx + r * 0.707).toFixed(1)} ${(cy - r * 0.707).toFixed(1)}" fill="none" stroke="#3d6fe0" stroke-width="10" stroke-linecap="round" opacity=".9"/>`
const gear = (cx, cy) => {
  const teeth = Array.from({ length: 8 }, (_, i) => `<rect x="-9" y="-50" width="18" height="22" rx="5" transform="rotate(${i * 45})"/>`).join('')
  return `<g transform="translate(${cx} ${cy})" fill="#ffcc4d"><circle r="36"/>${teeth}<circle r="15" fill="#e9f1ff"/></g>`
}
const it = page('#e9f1ff', '#bfd8ff', `
  <clipPath id="screenClip"><rect x="262" y="145" width="356" height="220" rx="14"/></clipPath>
`, `
  <circle cx="440" cy="285" r="220" fill="#ffffff" opacity=".45"/>
  ${wifiArc(175, 200, 36)}${wifiArc(175, 200, 60)}${wifiArc(175, 200, 84)}
  <circle cx="175" cy="200" r="10" fill="#2f61d0"/>
  ${gear(680, 155)}
  <path d="M 132 432 L 162 412 L 198 428 M 162 412 L 178 462" stroke="#5578e0" stroke-width="4" fill="none" opacity=".7" stroke-linecap="round"/>
  <circle cx="132" cy="432" r="10" fill="#3d6fe0"/><circle cx="198" cy="428" r="8" fill="#57c8ef"/><circle cx="178" cy="462" r="7" fill="#ffcc4d"/>
  <path d="M 232 385 L 648 385 L 702 435 Q 708 446 690 446 L 190 446 Q 172 446 178 435 Z" fill="#eef4ff" stroke="#728fd6" stroke-width="5" stroke-linejoin="round"/>
  <rect x="392" y="415" width="96" height="14" rx="7" fill="#c3d4f5"/>
  <rect x="242" y="125" width="396" height="260" rx="26" fill="#eef4ff" stroke="#728fd6" stroke-width="5"/>
  <rect x="262" y="145" width="356" height="220" rx="14" fill="#1d3160"/>
  <g clip-path="url(#screenClip)">
    <rect x="282" y="174" width="70" height="16" rx="8" fill="#57c8ef"/>
    <rect x="360" y="174" width="100" height="16" rx="8" fill="#ffcc4d"/>
    <rect x="468" y="174" width="60" height="16" rx="8" fill="#ff8a6b"/>
    <rect x="302" y="200" width="60" height="16" rx="8" fill="#7ce0a3"/>
    <rect x="370" y="200" width="130" height="16" rx="8" fill="#9fb8ff"/>
    <rect x="302" y="226" width="110" height="16" rx="8" fill="#ffcc4d"/>
    <rect x="420" y="226" width="90" height="16" rx="8" fill="#57c8ef"/>
    <rect x="518" y="226" width="10" height="16" rx="5" fill="#ffffff" opacity=".85"/>
    <text x="440" y="342" font-family="Consolas, 'Courier New', monospace" font-size="88" font-weight="700" fill="#57c8ef" text-anchor="middle">&lt;/&gt;</text>
  </g>
  ${sparkle(120, 118, 1, '#ffffff', 0.85)}
  ${sparkle(790, 300, 0.9, '#ffffff', 0.8)}
  ${sparkle(560, 92, 0.8, '#ffffff', 0.75)}
`)

/* ------------------------------- 音乐 ------------------------------- */
const keyboardKeys = [230, 290, 350, 410, 470, 530, 590, 650].map((x) => `<path d="M ${x} 404 L ${x} 480"/>`).join('')
const blackKeys = [213, 273, 393, 453, 513, 633].map((x) => `<rect x="${x}" y="404" width="34" height="58" rx="8" fill="#2d3d75"/>`).join('')
const staffLines = [118, 144, 170, 196, 222].map((y) => `<path d="M 110 ${y} L 770 ${y}"/>`).join('')
const music = page('#fff0ea', '#ffd0bc', '', `
  <circle cx="440" cy="280" r="220" fill="#ffffff" opacity=".5"/>
  <g stroke="#d98b6f" stroke-width="4" stroke-linecap="round" opacity=".5" fill="none">${staffLines}</g>
  <path d="M 398 160 L 562 128 L 562 150 L 398 182 Z" fill="#2d3d75"/>
  <rect x="398" y="160" width="14" height="132" fill="#2d3d75"/>
  <rect x="548" y="128" width="14" height="134" fill="#2d3d75"/>
  <ellipse cx="370" cy="300" rx="42" ry="30" transform="rotate(-22 370 300)" fill="#2d3d75"/>
  <ellipse cx="520" cy="268" rx="42" ry="30" transform="rotate(-22 520 268)" fill="#2d3d75"/>
  <ellipse cx="358" cy="288" rx="16" ry="8" transform="rotate(-22 358 288)" fill="#ffffff" opacity=".22"/>
  <ellipse cx="508" cy="256" rx="16" ry="8" transform="rotate(-22 508 256)" fill="#ffffff" opacity=".22"/>
  <rect x="674" y="235" width="12" height="100" fill="#e86a4c"/>
  <ellipse cx="650" cy="330" rx="30" ry="22" transform="rotate(-20 650 330)" fill="#e86a4c"/>
  <path d="M 686 240 C 714 252 726 282 712 314 C 716 286 706 264 686 258 Z" fill="#e86a4c"/>
  <rect x="165" y="395" width="550" height="90" rx="20" fill="#fffaf2" stroke="#b8442e" stroke-width="5"/>
  <g stroke="#e3b3a3" stroke-width="3">${keyboardKeys}</g>
  ${blackKeys}
  ${sparkle(180, 180, 1, '#ffffff', 0.85)}
  ${sparkle(752, 366, 0.9, '#ffffff', 0.75)}
  ${sparkle(140, 340, 0.7, '#ffffff', 0.65)}
`)

/* ------------------------------- 美术 ------------------------------- */
const art = page('#fff2e4', '#ffd7bc', '', `
  <circle cx="440" cy="285" r="220" fill="#ffffff" opacity=".55"/>
  <path d="M 255 340 C 205 240 305 140 450 145 C 600 150 702 235 696 345 C 690 445 570 480 460 465 C 425 460 400 438 365 440 C 312 443 275 405 255 340 Z" fill="#b06a45" opacity=".18" transform="translate(9 12)"/>
  <path d="M 255 340 C 205 240 305 140 450 145 C 600 150 702 235 696 345 C 690 445 570 480 460 465 C 425 460 400 438 365 440 C 312 443 275 405 255 340 Z" fill="#fffaf2" stroke="#f0cbb0" stroke-width="5"/>
  <circle cx="575" cy="365" r="34" fill="#ffd7bc" stroke="#f0cbb0" stroke-width="5"/>
  <circle cx="335" cy="255" r="42" fill="#3f7bdc"/><ellipse cx="322" cy="240" rx="13" ry="9" fill="#ffffff" opacity=".32" transform="rotate(-25 322 240)"/>
  <circle cx="435" cy="205" r="34" fill="#f5c04a"/><ellipse cx="425" cy="194" rx="11" ry="8" fill="#ffffff" opacity=".35" transform="rotate(-25 425 194)"/>
  <circle cx="535" cy="225" r="38" fill="#4ca86b"/><ellipse cx="523" cy="212" rx="12" ry="8" fill="#ffffff" opacity=".32" transform="rotate(-25 523 212)"/>
  <circle cx="290" cy="340" r="31" fill="#ef6a50"/><ellipse cx="280" cy="329" rx="10" ry="7" fill="#ffffff" opacity=".32" transform="rotate(-25 280 329)"/>
  <circle cx="648" cy="300" r="32" fill="#8a6bd8"/><ellipse cx="638" cy="289" rx="10" ry="7" fill="#ffffff" opacity=".32" transform="rotate(-25 638 289)"/>
  <circle cx="515" cy="410" r="29" fill="#3bb2b0"/><ellipse cx="505" cy="400" rx="9" ry="6" fill="#ffffff" opacity=".32" transform="rotate(-25 505 400)"/>
  <g transform="translate(760 130) rotate(28)">
    <rect x="-15" y="-140" width="30" height="210" rx="15" fill="#3bb2b0"/>
    <rect x="-15" y="-72" width="30" height="14" fill="#2a9694"/>
    <rect x="-19" y="68" width="38" height="40" rx="8" fill="#e8b64c"/>
    <path d="M -22 106 C -24 140 -10 168 0 182 C 10 168 24 140 22 106 Z" fill="#8a6bd8"/>
    <path d="M -10 114 C -12 140 -4 158 0 168" stroke="#b09af0" stroke-width="5" fill="none" stroke-linecap="round" opacity=".65"/>
  </g>
  <circle cx="150" cy="195" r="11" fill="#3f7bdc"/>
  <circle cx="760" cy="400" r="9" fill="#f5c04a"/>
  <circle cx="170" cy="440" r="13" fill="#ef6a50"/>
  <circle cx="805" cy="255" r="8" fill="#4ca86b"/>
  <circle cx="215" cy="130" r="7" fill="#8a6bd8"/>
  ${sparkle(108, 300, 0.9, '#ffffff', 0.85)}
  ${sparkle(700, 470, 0.8, '#ffffff', 0.7)}
`)

/* ------------------------------- 体育 ------------------------------- */
const sport = page('#fff6e0', '#ffe0a3', `
  <linearGradient id="ball" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffa24d"/><stop offset="1" stop-color="#ea722f"/></linearGradient>
`, `
  <circle cx="440" cy="280" r="215" fill="#ffffff" opacity=".45"/>
  <path d="M 110 505 Q 440 462 770 505" stroke="#ffffff" stroke-width="12" fill="none" stroke-linecap="round" opacity=".55"/>
  <path d="M 145 532 Q 440 495 735 532" stroke="#ffffff" stroke-width="10" fill="none" stroke-linecap="round" opacity=".35"/>
  <rect x="115" y="202" width="115" height="16" rx="8" fill="#f2a35c" opacity=".8"/>
  <rect x="100" y="270" width="155" height="20" rx="10" fill="#f2a35c" opacity=".8"/>
  <rect x="130" y="338" width="105" height="14" rx="7" fill="#f2a35c" opacity=".8"/>
  <ellipse cx="445" cy="468" rx="130" ry="18" fill="#b9791f" opacity=".2"/>
  <circle cx="440" cy="285" r="152" fill="url(#ball)" stroke="#223a66" stroke-width="10"/>
  <path d="M 440 133 L 440 437 M 288 285 L 592 285" stroke="#223a66" stroke-width="9"/>
  <path d="M 440 133 C 352 190 352 380 440 437 M 440 133 C 528 190 528 380 440 437" stroke="#223a66" stroke-width="9" fill="none"/>
  <path d="M 332 190 A 132 132 0 0 1 425 152" stroke="#ffffff" stroke-width="16" fill="none" stroke-linecap="round" opacity=".3"/>
  <g transform="translate(665 175) rotate(8)">
    <polygon points="-36,-88 -10,-88 14,-12 -12,-12" fill="#e05a45"/>
    <polygon points="36,-88 10,-88 -14,-12 12,-12" fill="#f0803c"/>
    <circle r="50" fill="#ffc94d" stroke="#b9841c" stroke-width="6"/>
    <circle r="37" fill="none" stroke="#e8a72e" stroke-width="5"/>
    <polygon points="${starPoints(0, 0, 22, 9, 5, -90)}" fill="#fffaf0"/>
  </g>
  ${sparkle(150, 130, 1.1, '#ffffff', 0.85)}
  ${sparkle(770, 390, 0.9, '#ffffff', 0.8)}
  ${sparkle(230, 462, 0.8, '#ffffff', 0.75)}
`)

/* ------------------------------- 其他 ------------------------------- */
const bulbRays = [-150, -120, -90, -60, -30].map((deg) => {
  const a = (deg * Math.PI) / 180
  const x1 = 440 + 142 * Math.cos(a), y1 = 268 + 142 * Math.sin(a)
  const x2 = 440 + 174 * Math.cos(a), y2 = 268 + 174 * Math.sin(a)
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`
}).join(' ')
const other = page('#eef1fb', '#ccd7f2', `
  <linearGradient id="bulb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe38f"/><stop offset="1" stop-color="#ffc94d"/></linearGradient>
`, `
  <circle cx="440" cy="280" r="220" fill="#ffffff" opacity=".5"/>
  <circle cx="440" cy="278" r="150" fill="#ffffff" opacity=".35"/>
  <path d="M 440 456 C 390 440 330 438 280 452 L 294 506 C 345 492 395 496 440 516 Z" fill="#fffaf2" stroke="#5578e0" stroke-width="5" stroke-linejoin="round"/>
  <path d="M 440 456 C 490 440 550 438 600 452 L 586 506 C 535 492 485 496 440 516 Z" fill="#fffaf2" stroke="#5578e0" stroke-width="5" stroke-linejoin="round"/>
  <path d="M 440 456 L 440 516" stroke="#5578e0" stroke-width="5"/>
  <g stroke="#b9cbf5" stroke-width="3" stroke-linecap="round" fill="none">
    <path d="M 318 470 Q 365 475 402 488"/><path d="M 322 487 Q 365 492 396 503"/>
    <path d="M 562 470 Q 515 475 478 488"/><path d="M 558 487 Q 515 492 484 503"/>
  </g>
  <g transform="translate(0 10)">
    <path d="${bulbRays}" stroke="#f2b84b" stroke-width="11" stroke-linecap="round"/>
    <path d="M 440 140 C 362 140 310 196 310 268 C 310 318 340 348 372 374 C 384 384 390 394 392 408 L 488 408 C 490 394 496 384 508 374 C 540 348 570 318 570 268 C 570 196 518 140 440 140 Z" fill="url(#bulb)"/>
    <path d="M 370 220 C 350 250 348 290 365 320" stroke="#ffffff" stroke-width="12" fill="none" stroke-linecap="round" opacity=".55"/>
    <path d="M 405 335 L 420 285 L 440 318 L 460 285 L 475 335" stroke="#fffaf0" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="398" y="402" width="84" height="18" rx="9" fill="#3a55b0"/>
    <rect x="402" y="418" width="76" height="16" rx="8" fill="#4d6bd8"/>
    <rect x="412" y="434" width="56" height="16" rx="10" fill="#2b376e"/>
  </g>
  ${sparkle(170, 160, 1.1, '#ffffff', 0.85)}
  ${sparkle(752, 172, 0.9, '#ffcf55', 0.95)}
  ${sparkle(780, 360, 0.8, '#ffffff', 0.75)}
  ${sparkle(128, 372, 0.7, '#ffffff', 0.7)}
  <circle cx="715" cy="270" r="10" fill="#ffcf55" opacity=".85"/>
  <circle cx="190" cy="272" r="8" fill="#5578e0" opacity=".55"/>
`)

const covers = { chinese, math, english, physics, chemistry, biology, history, geography, politics, it, music, art, sport, other }

const previewAt = process.argv.indexOf('--preview')
const previewDir = previewAt > -1 ? process.argv[previewAt + 1] : undefined
if (previewDir) mkdirSync(previewDir, { recursive: true })

mkdirSync(OUT, { recursive: true })
const names = Object.keys(covers)
const sheetCols = 4
const sheet = createCanvas(sheetCols * 440, Math.ceil(names.length / sheetCols) * 275)
const sheetCtx = sheet.getContext('2d')

for (const [i, name] of names.entries()) {
  const img = await loadImage(Buffer.from(covers[name]))
  const canvas = createCanvas(W, H)
  const ctx = canvas.getContext('2d')
  ctx.drawImage(img, 0, 0, W, H)
  const webp = await canvas.encode('webp', 86)
  writeFileSync(join(OUT, `${name}.webp`), webp)
  console.log(`${name.padEnd(10)} ${(webp.length / 1024).toFixed(1)} KB`)
  if (previewDir) {
    writeFileSync(join(previewDir, `${name}.png`), await canvas.encode('png'))
  }
  const col = i % sheetCols
  const row = Math.floor(i / sheetCols)
  sheetCtx.drawImage(img, col * 440, row * 275, 440, 275)
}
if (previewDir) writeFileSync(join(previewDir, 'sheet.png'), await sheet.encode('png'))

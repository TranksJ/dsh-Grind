/** 关系图方框里的小图。旁边有名字，所以读屏时跳过。画的出处见 `art/README.md`。 */
import type { ReactNode } from 'react'

import type { Thing } from '../../model/lecture/things.js'
import astronaut from './art/thing-astronaut.webp'
import bulb from './art/thing-bulb.webp'
import cpu from './art/thing-cpu.webp'
import earth from './art/thing-earth.webp'
import ground from './art/thing-ground.webp'
import lamp from './art/thing-lamp.webp'
import people from './art/thing-people.webp'
import person from './art/thing-person.webp'
import ram from './art/thing-ram.webp'
import laptop from './art/thing-laptop.webp'
import phone from './art/thing-phone.webp'
import server from './art/thing-server.webp'
import file from './art/thing-file.webp'
import coins from './art/thing-coins.webp'
import shop from './art/thing-shop.webp'
import factory from './art/thing-factory.webp'
import bank from './art/thing-bank.webp'
import drop from './art/thing-drop.webp'
import ice from './art/thing-ice.webp'
import cloud from './art/thing-cloud.webp'
import tree from './art/thing-tree.webp'
import sun from './art/thing-sun.webp'
import torch from './art/thing-torch.webp'

const ART: Readonly<Record<Exclude<Thing, 'moon'>, string>> = { sun, earth, ground, person, people, astronaut, cpu, ram, lamp, torch, bulb, laptop, phone, server, file, coins, shop, factory, bank, drop, ice, cloud, tree }
const [WIDE, TALL] = [76, 52]
/** 图上印着的小鲸鱼在哪、那一块底色是什么，照着盖掉。换图时要跟着量。 */
const WHALES: Partial<Record<Thing, readonly [string, string]>> = {
  astronaut: ['#3952f8', 'M-3.3 14.6h7v5.5h-7z'],
  bank: ['#fafcff', 'M-9.7 7.5h15.8v8.8h-15.8zM1.8 7h7.3v4.7h-7.3z'],
  bulb: ['#fddf37', 'M-11.4 9.9h22.8v12.5h-22.8z'],
  coins: ['#fee11e', 'M-3.6 20.8h28.7v16.9h-28.7z'],
  cpu: ['#fcfdff', 'M-17.2 12.2h27.6v16.4h-27.6zM5.5 12.2h11v7.3h-11z'],
  drop: ['#4660fd', 'M-11 29.6h23v13h-23z'],
  earth: ['#4360fd', 'M1 18.7h20.5v10.9h-20.5z'],
  factory: ['#4963fc', 'M-9.5 30.4h19.9v10.7h-19.9z'],
  file: ['#fbfcfe', 'M-11 5.5h17.4v10.9h-17.4z'],
  lamp: ['#515ef9', 'M-2.2 11.7h8.4v5.2h-8.4zM3.5 10.1h4.7v4.2h-4.7z'],
  laptop: ['#4667fc', 'M-5.1 11.2h23.8v14h-23.8z'],
  people: ['#5a66f5', 'M-13.5 26h6.9v3.9h-6.9z'],
  person: ['#4a63ee', 'M-4.1 14.8h8.4v4.4h-8.4z'],
  phone: ['#436dfc', 'M-8.5 17.9h17v10.4h-17z'],
  ram: ['#5361fb', 'M-7.6 19.4h15.2v8.1h-15.2z'],
  server: ['#4867f8', 'M6.2 21.3h10.2v7.8h-10.2zM12.3 17.9h6.6v5.7h-6.6z'],
  shop: ['#4667f9', 'M18.8 22.6h14.7v9.9h-14.7z'],
  torch: ['#5160fc', 'M-29.3 21.8h16.3v9.5h-16.3z'],
  ground: ['#fff', 'M9.1 24.4h13.1v8.1h-13.1z'],
}

/** `x` 是正中间，`y` 是上边。月亮由程序画，亮的一半一定朝着光来的方向，`light` 是那个方向的度数。 */
export function ThingArt({ thing, x, y, light = 0 }: { readonly thing: Thing; readonly x: number; readonly y: number; readonly light?: number | undefined }): ReactNode {
  const whale = WHALES[thing]
  if (thing !== 'moon') {
    const art = <image data-dt2-thing={thing} aria-hidden="true" href={ART[thing]} x={x - WIDE / 2} y={y} width={WIDE} height={TALL} />
    return whale ? <>{art}<path aria-hidden="true" transform={`translate(${x} ${y})`} fill={whale[0]} d={whale[1]} /></> : art
  }
  return (
    <g data-dt2-thing="moon" aria-hidden="true" className="dt2-moon" transform={`translate(${x} ${y + TALL / 2}) rotate(${Math.round(light)})`}>
      <circle r={23} /><path d="M0 -23A23 23 0 0 1 0 23Z" /><circle className="dt2-moon-edge" r={23} />
    </g>
  )
}

import {useState} from 'react'
import earth from '../../ui/art/thing-earth.webp'
import {kepler,orbital,tau} from '../../../model/lecture/labs/rigid-frame.js'
import {Drag,Guide,Skin,Tag,amber,blue,ink,muted,paper,seq,spot,teal,type SceneProps} from './paper.js'
import {clean} from './plot-paper.js'
import {extent,Label,Tap} from './step-paper.js'

type Flight=ReturnType<typeof kepler>
const degrees=(angle:number)=>angle*360/tau
const angleStep=.01
const angleText=(value:number)=>{
  const v=Math.abs(value)
  return (v>=1e5||v>0&&v<angleStep?clean(v,5):String(+v.toFixed(2)))+'°'
}

// 用同一焦点和比例，给两组轨道都留出近心点与远心点的位置。
function projection(a:Flight,{compact,counterpart}:SceneProps){
  const other=counterpart?orbital(counterpart):a
  const near=Math.max(a.rp,other.rp),far=Math.max(a.ra,other.ra)
  const s=Math.min((compact?308:280)/(near+far),(compact?115:121)/Math.max(a.b,other.b))
  const u=(compact?200:170)+(far-near)*s/2,y=compact?187:146
  const x=u-a.e*a.a*s,rx=a.a*s,ry=a.b*s,r=a.rp*s
  return {x,y,u,s,rx,ry,r,start:u+r,lo:u-a.ra*s}
}
type Frame=ReturnType<typeof projection>

function Primary({u,y,r,zh}:{u:number;y:number;r:number;zh:boolean}){
  const [failed,fail]=useState(false)
  const size=Math.min(40,r*.75)
  return <g transform={`translate(${u} ${y})`} {...spot('focus',zh?'中心天体位于焦点 F':'Primary at focus F')}>
    {size>10&&(!failed?
      <image href={earth} x={-size/2} y={-size/2} width={size} height={size} aria-hidden onError={()=>fail(true)}/>:
      <circle r={size/2} fill={blue} stroke={paper} strokeWidth={2}/>)}
    {size>10&&!failed&&<rect x={size*.02} y={-size*.14} width={size*.4} height={size*.21} fill="#4360fd"/>}
    <circle r={3} fill={ink} stroke={paper} strokeWidth={1.4}/>
    <Tag x={-size/2-10} y={6} size={17} strong>F</Tag>
  </g>
}

function Craft(){
  return <Skin name="physics/satellite" x={-32} y={-6.72} w={64} h={13.44}>
    <path stroke={ink} strokeWidth={3} d="M-20 0H20"/>
    {[-1,1].map(side=><g key={side} transform={`scale(${side} 1)`}>
      <rect x={10} y={-5} width={21} height={10} rx={1.8} fill={blue} stroke={ink}/>
      <path d="M17 -5V5M24 -5V5M10 0H31" stroke={paper} strokeWidth={.8}/>
    </g>)}
    <rect x={-7} y={-7} width={14} height={14} rx={2} fill={amber} stroke={ink}/>
    <circle r={4} fill={paper} stroke={ink}/>
  </Skin>
}

// 每块都由真实的起止偏近点角确定。SVG 的弧段与椭圆重合，最后一块只涂到卫星。
function Sectors({scene,a,frame}:{scene:SceneProps;a:Flight;frame:Frame}){
  const {p,zh}=scene,{u,y,s,rx,ry}=frame
  const point=(b:Flight)=>(u+s*b.x)+' '+(y-s*b.y)
  const dots=scene.uid+'-p18-dots'
  let from=kepler(p,0)
  return <g>
    <defs>
      <pattern id={dots} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
        <rect width={4} height={4} fill={blue} fillOpacity={.14}/>
        <circle cx={2} cy={2} r={.74} fill={blue} fillOpacity={.38}/>
      </pattern>
    </defs>
    {seq(8).map(i=>{
      if(a.fraction<=i/8)return null
      const to=kepler(p,a.period*Math.min(a.fraction,(i+1)/8))
      const d=`M${u} ${y}L${point(from)}A${rx} ${ry} 0 0 0 ${point(to)}Z`
      const area=clean(to.area-from.area,5)
      from=to
      return <path key={i} d={d} fill={i%2?blue:`url(#${dots})`} fillOpacity={i%2?.09:1} stroke={blue} strokeOpacity={.45} strokeWidth={1.2}
        {...spot('sector'+i,(zh?'第 '+(i+1)+' 份扫过 ':'Sector '+(i+1)+' swept ')+area+' km²')}/>
    })}
  </g>
}

function Direction({x,y,rx,ry,E,color}:{x:number;y:number;rx:number;ry:number;E:number;color:string}){
  const dx=-rx*Math.sin(E),dy=-ry*Math.cos(E)
  return <path transform={`translate(${x+rx*Math.cos(E)} ${y-ry*Math.sin(E)}) rotate(${degrees(Math.atan2(dy,dx))})`}
    d="M-6 -5L7 0L-6 5L-3 0Z" fill={color} stroke={color} strokeWidth={1}/>
}


// 刚起步时两个中心常常相距不到一个图标。只在空白足够时截取同一幅图的局部，
// 坐标和曲率一起放大，保留真实的夹角，不把两个位置挪开。
function Detail({scene,frame,sat,sy,cx,cy}:{scene:SceneProps;frame:Frame;sat:number;sy:number;cx:number;cy:number}){
  const {x,y,u,lo,r,rx,ry}=frame,id=scene.uid+'-p18-zoom'
  const left=(lo+u-r)/2,top=y-8
  const X=(v:number)=>4*(v-(sat+cx)/2),Y=(v:number)=>4*(v-(sy+cy)/2)
  const label=scene.zh?'起步局部 ×4':'Detail ×4'
  // 裁剪不改变 SVG 的外接框。圈问只取看得见的四角，避免整条放大椭圆抢走命中。
  return <g transform={`translate(${left} ${top})`}>
    <defs><clipPath id={id}><rect x={-42} y={-42} width={84} height={84} rx={4}/></clipPath></defs>
    <g clipPath={`url(#${id})`}>
      <ellipse cx={X(x)} cy={Y(y)} rx={rx*4} ry={ry*4} stroke={blue} fill="none" strokeWidth={2}/>
      <circle cx={X(u)} cy={Y(y)} r={r*4} stroke={teal} strokeDasharray="4 5" fill="none" strokeWidth={2}/>
      <Guide x={X(u)} y={Y(y)} u={X(sat)} v={Y(sy)} color={blue} dash={false} width={1.5}/>
      <Guide x={X(u)} y={Y(y)} u={X(cx)} v={Y(cy)} color={teal} width={1.5}/>
      <circle cx={X(sat)} cy={Y(sy)} r={6} fill={blue} stroke={paper} strokeWidth={1.5}/>
      <circle cx={X(cx)} cy={Y(cy)} r={7} fill={Math.hypot(X(cx),Y(cy))<6?'none':paper} stroke={teal} strokeWidth={2.6}/>
    </g>
    <path {...spot('detail',label)} d="M-32 -44H-44V-32M32 -44H44V-32M-32 44H-44V32M32 44H44V32" stroke={muted} strokeWidth={1.4} fill="none"/>
    <Tag x={0} y={65} color={muted} size={15}>{label}</Tag>
  </g>
}

function Diagram({a,scene}:{a:Flight;scene:SceneProps}){
  const frame=projection(a,scene)
  const {x,y,u,r,rx,ry,lo,start,s}=frame,{zh,compact}=scene
  const sat=u+s*a.x,sy=y-s*a.y,cx=u+r*Math.cos(a.old),cy=y-r*Math.sin(a.old)
  const close=Math.hypot(sat-cx,sy-cy)<14
  const handle=a.e?(zh?'远心点':'Apoapsis'):(zh?'向左拖':'Drag left')
  const resting=a.e?handle:(zh?'圆轨道左端':'Left edge of the circular orbit')
  const label=!scene.trying?resting:a.e?(zh?'拖动远心点调节偏心率':'Drag apoapsis to change eccentricity'):
    (zh?'向左拖动增大偏心率':'Drag left to increase eccentricity')
  const craft=a.e?(zh?'变轨后的卫星':'Boosted satellite'):(zh?'未加速的卫星':'Unboosted satellite')
  const arc=r*.63,pt=(v:number)=>(u+arc*Math.cos(v))+' '+(y-arc*Math.sin(v))
  return <g>
    <Sectors a={a} scene={scene} frame={frame}/>
    <ellipse cx={x} cy={y} rx={rx} ry={ry} stroke={blue} strokeWidth={2.4} fill="none"
      {...spot('path',zh?'卫星轨道，逆时针':'Satellite path, counterclockwise','line')}/>
    <circle cx={u} cy={y} r={r} fill="none" stroke={teal} strokeDasharray="4 5" strokeWidth={2}
      {...spot('circle',zh?'同伴沿原圆轨道逆时针飞行':'Companion moves counterclockwise on the original circle','line')}/>
    <Direction x={x} y={y} rx={rx} ry={ry} E={2.25} color={blue}/>
    {r>=16&&<Direction x={u} y={y} rx={r} ry={r} E={4.5} color={teal}/>}
    <Guide x={u} y={y} u={start} v={y} color={muted} width={1.2} dash={false}/>
    <path d={`M${start} ${y-5}l5 5-5 5-5-5Z`} fill={ink} stroke={paper} strokeWidth={1.5}/>
    <path d={`M${start+9} ${y+3}l13 13v61`} fill="none" stroke={muted} strokeWidth={1.1}/>
    <Tag x={Math.min(compact?358:308,start+13)} y={y+98} size={16} id="launch"
      word={zh?'两颗卫星同点同时出发':'Shared start at the same time'}>{zh?'共同起点':'Start'}</Tag>
    {(a.e>0||scene.trying)&&<g>
      <path d={`M${lo-11} ${y+10}l-8 8v59`} fill="none" stroke={muted} strokeWidth={1.1}/>
      <Tag x={Math.max(39,lo-10)} y={y+98} size={15} color={muted} id={a.e?'apoapsis':'handle'}
        word={a.e?(zh?'远心点，离焦点最远':'Apoapsis, farthest from the focus'):label}>{handle}</Tag>
    </g>}
    <Guide x={u} y={y} u={cx} v={cy} color={teal} width={2}/>
    <Guide x={u} y={y} u={sat} v={sy} color={blue} dash={false} width={2.3}/>
    {Math.abs(a.lead)<180&&Math.abs(a.lead)>.1&&r>22&&
      <path d={`M${pt(a.old)}A${arc} ${arc} 0 0 ${a.lead<0?1:0} ${pt(a.theta)}`} stroke="var(--lab-ochre)" fill="none" strokeWidth={3.5}/>}
    {close&&a.e>0&&a.old<Math.PI/2&&u-r-lo>120&&ry>85&&
      <Detail scene={scene} frame={frame} sat={sat} sy={sy} cx={cx} cy={cy}/>}
    <Primary u={u} y={y} r={r} zh={zh}/>
    <g transform={`translate(${lo} ${y})`} {...spot('far',label)}>
      <circle r={11} stroke={blue} strokeWidth={1.8} strokeDasharray="3 4" fill={paper}/>
      <path d="M-4 -3L-7 0L-4 3M-7 0H7M4 -3L7 0L4 3" stroke={blue} strokeWidth={1.7} fill="none"/>
    </g>
    <g transform={`translate(${sat} ${sy}) rotate(${degrees(Math.atan2(-a.vy,a.vx))})`}
      {...spot('orbiter',craft)}>
      <Craft/>
    </g>
    <circle cx={cx} cy={cy} r={close?10:6} fill={close?'none':paper} stroke={teal} strokeWidth={3}
      {...spot('companion',zh?'沿原圆轨道飞行':'Companion on original circle')}/>
    <Drag cx={lo} cy={y} control="eccentricity" fixed value={v=>{
      const ra=Math.max(a.rp,(u-v)/s)
      return (ra-a.rp)/(ra+a.rp)
    }} label={zh?'偏心率（轨道左端）':'eccentricity (left handle)'}/>
    <Label x={compact?200:170} y={compact?325:306} width={compact?390:324} size={15} tone={muted}
      text={scene.trying?(zh?'F 为焦点 · 卫星放大 · 点色条跳到每份末尾':'Focus F · Satellite enlarged · Tap a bar to jump'):
        (zh?'F 为焦点　·　天体示意，卫星放大':'Focus F · Satellite enlarged')}/>
  </g>
}

function Reading({x,y,width,label,value,color,id,dashed=false}:{x:number;y:number;width:number;label:string;value:string;color:string;id:string;dashed?:boolean}){
  const w=width>220?34:26
  const size=Math.min(width>220?19:17,(width-w-16)/(extent(label)+extent(value)))
  return <g {...spot(id,label+' '+value)}>
    <Guide x={x} y={y-6} u={x+w} v={y-6} color={color} width={2.4} dash={dashed}/>
    <circle cx={x+w/2} cy={y-6} r={5} fill={dashed?paper:color} stroke={color} strokeWidth={2}/>
    <Tag x={x+w+9} y={y} color={color} size={size} anchor="start" strong>{label}</Tag>
    <Tag x={x+width} y={y} color={color} size={size} anchor="end" strong>{value}</Tag>
  </g>
}

function verdict(a:Flight,zh:boolean){
  if(a.theta===0)return zh?'同点出发 0°':'Same start · 0°'
  if(!a.e)return zh?'同轨同步 0°':'Same orbit · 0°'
  if(!a.lead)return zh?'转角相同 0°':'Equal angles · 0°'
  if(Math.abs(a.lead)<angleStep)return (zh?'角差':'Angle gap')+' < '+angleStep+'°'
  const angle=angleText(a.lead)
  return zh?(a.lead>0?'领先 ':'落后 ')+angle:angle+(a.lead>0?' ahead':' behind')
}
function reason(a:Flight,zh:boolean){
  if(!a.e)return zh?'没有加速，两颗卫星同速同行。':'No boost, same speed.'
  if(a.theta===0)return zh?'同时出发，只有一颗卫星加速。':'Only one gets a boost.'
  if(Math.abs(a.lead)<angleStep)return zh?'再比一比它们到焦点的距离。':'Compare their distances from F.'
  if(a.old>=tau)return (zh?'原圆上的同伴已转 ':'Companion · ')+clean(a.old/tau,4)+(zh?' 圈。':a.old===tau?' turn':' turns')
  // 瞬时角速度由角动量给出。回程即使转得更快，累计转角也可能仍落后。
  if(a.rp*a.vp/a.rr**2>a.vc/a.rp){
    if(a.lead<0)return zh?'现在转得快，仍没追上同伴。':'Faster now, still behind.'
    return zh?'此刻它转得比同伴快。':'It turns faster now.'
  }
  return zh?'离焦点越远，同样时间转角越小。':'Farther out, it turns slower.'
}

export function Orbit(scene:SceneProps){
  const {p,t,compact,zh}=scene,a=kepler(p,t)
  const left=compact?8:364,right=compact?392:624,w=right-left
  const result=verdict(a,zh),speed=clean(a.speed,6)+' km/s'
  const main=a.e?(zh?'变轨后':'Boosted'):(zh?'未加速':'No boost')
  const other=zh?'原圆轨道':'Original'
  const current=angleText(degrees(a.theta)),old=angleText(degrees(a.old))
  const lap=a.laps+1
  const clock=(a.laps?(zh?'第 '+lap+' 圈 · ':'Orbit '+lap+' · '):'')+clean(t,6)+' s'
  const delta=clean(a.period/8,6)+' s'
  // 面积课讲的是累计值，外部读数保留。在图中另外给出完整一份的面积。
  const each=scene.paired||scene.focus==='area'&&!scene.trying
  const km2=each?Math.PI*a.a*a.b/8:a.area
  const value=km2>=1000&&km2<1e10?Number(km2.toPrecision(6)).toLocaleString('en-US'):clean(km2,5)
  const areaLabel=each?(zh?'每份面积':'Per sector'):(zh?'已扫面积':'Swept')
  const area=areaLabel+' '+value+' km²'
  const equal=zh?'每份 '+delta+'，面积相等':'Equal areas in '+delta+' each'
  const horizon=Math.max(a.period,scene.counterpart?orbital(scene.counterpart).period:0)
  const title=zh?'累计转角':'Total angle'
  const description=zh?'两颗卫星同点同时逆时针出发，中心天体在焦点 F。':'Both start together at the same point and move counterclockwise around focus F.'
  const text=[description,clock,title,main,current,other,old,result,speed,equal,area].join(' · ')
  const size=Math.min(compact?24:30,(compact?185:w)/extent(result))
  const leadY=compact?353:154,markWidth=extent(result)*size
  const note=reason(a,zh)
  // 主图按读角精度比较。圈问保留未舍入的带符号角差，过零前后仍能追溯。
  const lead=(zh?'累计领先角 ':'Unwrapped lead ')+a.lead+'°'
  return <g role="group" aria-label={text} style={{fontVariantNumeric:'tabular-nums'}}>
    <Diagram a={a} scene={scene}/>
    <Tag x={left} y={compact?22:27} size={compact?18:19} strong anchor="start">{title}</Tag>
    <Tag x={right} y={compact?22:27} size={17} color={muted} anchor="end" id="time" word={clock}>{clock}</Tag>
    <Reading x={left} y={compact?50:66} width={compact?182:w} color={blue} label={main} value={current} id="turn"/>
    <Reading x={compact?210:left} y={compact?50:101} width={compact?182:w} color={teal} label={other} value={old} id="oldTurn" dashed/>
    <path d={`M${left-4} ${leadY+1}l4 -10l${markWidth} -2l-4 11Z`} fill={amber}/>
    <text x={left} y={leadY} className="dt2-lab-bare" fontSize={size} fontWeight={700} fill={blue} {...spot('lead',lead)}>{result}</text>
    {!compact&&<Tag x={left} y={186} anchor="start" size={Math.min(16,w/extent(note))}>{note}</Tag>}
    <Tag x={compact?right:left} y={compact?351:220} anchor={compact?'end':'start'} color={blue} size={17} id="v" word={speed}>
      {compact?'v  ':zh?'此刻速率　':'Speed now  '}{speed}
    </Tag>
    <g {...spot('slices',equal)}>
      {seq(8).map(i=>{
        const x=left+i*(w+4)/8,y=compact?365:241,width=(w+4)/8-4
        const begin=a.period*(a.laps+i/8),end=a.period*(a.laps+(i+1)/8)
        const target=Math.min(end,horizon)
        const label=end>horizon?zh?'到对比终点':'End of comparison':
          zh?'看第 '+(i+1)+' 份末尾':'End of sector '+(i+1)
        return <g key={i}>
          {begin<horizon?<rect x={x} y={y} width={width} height={9} fill={blue} fillOpacity={.1} rx={1}/>:
            <path d={`M${x} ${y+4.5}h${width}`} stroke={muted} strokeDasharray="3 4"/>}
          <rect x={x} y={y} width={width*Math.min(1,Math.max(0,a.fraction*8-i))} height={9} fill={blue} fillOpacity={i%2?.45:.85} rx={1}/>
          {scene.trying&&begin<horizon&&<Tap x={x+width/2} y={y+4} w={width+3} h={compact?24:28} control="time" value={target}
            label={label}/>}
        </g>
      })}
    </g>
    {compact?<g>
      <Label x={97} y={393} size={16} width={187} text={(zh?'等面积 · ':'Equal areas · ')+delta+(zh?'/份':'')}/>
      <Label x={294} y={393} size={16} width={198} text={area} tone={muted} id="area"/>
    </g>:<g>
      <Tag x={left} y={277} size={Math.min(17,w/extent(equal))} anchor="start">{equal}</Tag>
      <Tag x={left} y={306} color={muted} size={16} anchor="start" id="area" word={area}>{area}</Tag>
    </g>}
  </g>
}

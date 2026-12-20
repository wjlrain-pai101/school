import type { ReactNode } from 'react'

// 所有画面按 720 × 360 的画纸构图，共用的笔触在局部坐标中绘制。
function stamp(x: number, y: number, scale: number, drawing: ReactNode, angle = 0) {
  return <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale})`}>{drawing}</g>
}

function repeat(n: number, draw: (index: number) => ReactNode) {
  return Array.from({ length: n }, (_, i) => <g key={i}>{draw(i)}</g>)
}

const sun = <g fill="#ffbd69">
  <circle r="77" opacity=".12"/><circle r="60" opacity=".24"/><circle r="44"/>
  <path d="M-37-12Q-21-48 15-37Q-15-37-37-12" fill="#ffe8a9"/>
</g>
const cloud = <path fill="#fffdf1" opacity=".86" d="M0 0Q9-11 35-9C41-31 64-32 76-19C88-55 132-55 137-20Q162-23 167-10Q197-11 211-2Q113 4 0 0"/>
const gulls = <path fill="none" stroke="#35575e" strokeWidth="3" d="M0 0q10-3 16 6q6-13 19-12M50 12q7-3 12 4q6-10 13-9M-26 25q7-3 11 3q3-8 11-8"/>
const hills = <g>
  <path fill="#a2c5b2" d="M0 137Q81 88 173 140T375 143Q487 77 576 130T720 105V262H0Z"/>
  <path fill="#699d8c" opacity=".84" d="M0 190Q126 102 253 175T487 177Q584 121 720 147V263H0Z"/>
  <path fill="#487e76" opacity=".56" d="M0 154Q66 138 155 199L290 247H0ZM720 132Q660 125 465 247H720Z"/>
</g>

function blades(x: number, y: number, size: number, color = '#407866') {
  return stamp(x,y,size,<path fill={color} d="M0 0Q-4-10-14-15Q-8-15-2-10L-6-29Q2-24 3-9Q7-20 17-20Q10-14 6 0Z"/>)
}

function blossom(x: number, y: number, r: number, color: string, face = false) {
  return stamp(x,y,r/10,<>
    {repeat(6,i=><ellipse cy="-6.5" rx="4.5" ry="6" fill={color} transform={`rotate(${60*i})`}/>)}
    <circle r="6" fill="#ffcc64"/>
    {face && <g fill="#673c30">
      <circle cx="-2.4" cy="-1" r=".72"/><circle cx="2.4" cy="-1" r=".72"/>
      <path d="M-2 1.1Q0 4 2 1.1" fill="none" stroke="#673c30" strokeWidth=".65"/>
      <circle cx="-3.8" cy="1" r="1" fill="#f48a68"/><circle cx="3.8" cy="1" r="1" fill="#f48a68"/>
    </g>}
  </>)
}

function meadow() {
  return <>
    <path fill="#b9ce83" d="M0 205Q115 155 305 216T720 182V360H0Z"/>
    <path fill="#8fbc78" d="M0 182Q242 259 399 216T720 229V360H0Z"/>
    <path fill="#679f69" d="M0 262Q108 219 343 274T720 232V360H0Z"/>
    <path fill="#e1e49a" opacity=".5" d="M8 232Q135 202 378 256Q201 232 8 232M452 290Q582 263 743 216Q659 269 452 290"/>
    {repeat(53,i=>blades(i*137%721,242+i*39%127,.18+i%5*.12,i%2?'#508969':'#a2bf68'))}
    {repeat(35,i=>blossom(i*193%709,243+(i*i*11+29*i)%112,2.3+i%5,i%3?'#ffe893':'#fffdf2'))}
  </>
}

function tree(x:number, y:number, size:number, autumn = false) {
  const [shade, main, tip] = autumn ? ['#b34135','#e86234','#ffad43'] as const : ['#225f57','#3d8c68','#93b862'] as const
  return stamp(x,y,size,<>
    <path d="M-11 0Q1-78-9-121L-44-171L-8-138L0-209L9-119L50-165Q-3-79 14 0Z" fill="#634738"/>
    <path d="M-2-5L0-91L4-64L7-5" fill="#ac7550"/>
    <g fill={shade}><ellipse cy="-187" rx="69" ry="62"/><ellipse cx="-52" cy="-160" rx="45" ry="38"/><ellipse cx="54" cy="-176" rx="51" ry="46"/></g>
    {repeat(34,i=><circle cx={Math.cos(i*7)*((i%8)*10+8)} cy={-195+Math.sin(i*7)*(12+i%6*8)}
      r={18+i%4*4} opacity={.54+i%3*.17} fill={i%5?main:tip}/>)}
    {repeat(41,i=><ellipse cx={i*13%169-86} cy={-142-(i*29%91)} rx="5" ry="2.6" fill={tip} opacity=".62"/>)}
    <path d="M-4-74Q16-147 70-159M-1-103Q-21-147-51-151" stroke="#634738" strokeWidth="6" fill="none"/>
  </>)
}

const kite = <>
  <path d="M0-48L43-4L0 57L-43-4Z" fill="#f55b43"/>
  <path d="M0-48L43-4H0L-43-4L0 57" fill="#ffd85c"/>
  <path d="M-43-4Q0-19 43-4M0-48V57" stroke="#91483d" strokeWidth="2" fill="none"/>
  <path d="M0 57Q11 82-8 97T0 143" stroke="#a66048" strokeWidth="2" fill="none"/>
  {repeat(3,i=><path transform={`translate(${i===1?-8:1} ${75+i*26}) rotate(${i*25-30})`} fill={i===1?'#22968a':'#ee6645'} d="M-12-7L12 7V-7L-12 7Z"/>)}
</>
export function Lianhua() {
  return <>
    {stamp(150,85,.93,sun)}{stamp(9,111,1,cloud)}{stamp(495,62,.7,cloud)}
    {hills}
    <g fill="#709697">
      {repeat(23,i=><rect x={124+i*22} y={114+i*47%76} width={16+i%4*2} height="86"/>)}
      <path d="M271 199L279 103L292 39L305 103L312 199Z"/>
      <path fill="#d3ede0" d="M292 39L298 120L293 191L289 120Z"/>
    </g>
    {meadow()}{tree(41,247,.88)}{tree(682,223,.54)}
    <path d="M428 253Q568 169 545 84" stroke="#70534a" strokeWidth="1.8" fill="none"/>
    {stamp(545,79,.99,kite,22)}{stamp(386,77,.42,kite,-20)}{stamp(193,55,.44,gulls)}
    {stamp(390,258,.86,<>
      <ellipse cy="64" rx="60" ry="7" fill="#356951" opacity=".42"/>
      <path d="M-6 13L-24 47L-47 41M5 15L17 36L27 63" stroke="#294961" strokeWidth="14" fill="none"/>
      <path d="M-46 36L-50 48M25 62L37 60" stroke="#fff7df" strokeWidth="10"/>
      <path fill="#ffb73e" d="M-18-20Q0-27 14-16L23 16L-23 20Z"/>
      <path d="M-9-11L-34 10L-52 6M9-10L28-17L45-6" stroke="#ffb73e" strokeWidth="12" fill="none"/>
      <circle cx="45" cy="-6" r="6" fill="#f7be91"/>
      <circle cx="-4" cy="-39" r="21" fill="#f7be91"/>
      <path d="M-21-25Q-48-49-13-65Q8-71 19-51L6-47L-3-38L-9-42Z" fill="#422e32"/>
      <circle cx="9" cy="-40" r="2.5" fill="#422e32"/>
      <path d="M-12-19Q-41-30-66-9L-39-12L-50-2Z" fill="#cd4433"/>
    </>)}
    {blades(82,369,2)}{blades(684,351,1.4)}
  </>
}

function maple(x:number, y:number, size:number, angle:number, color:string) {
  return stamp(x,y,size,<>
    <path fill={color} d="M0 22L-28 26L-23 16L-48-3L-35-5L-39-23L-18-11L-15-36L-8-30L0-57L10-29L19-37L18-12L38-25L35-6L49-4L24 14L27 25Z"/>
    <path d="M1 43L0-39M0 15L-28-8M0 15L28-9M-1-2L-11-21M1 1L13-19" stroke="#93502f" opacity=".73" strokeWidth="2.5" fill="none"/>
  </>,angle)
}

export function Autumn() {
  return <>
    {stamp(439,89,1.1,sun)}{stamp(331,116,.92,cloud)}{hills}
    <path fill="#c89455" d="M0 154Q181 128 308 197Q556 107 720 150V360H0Z"/>
    <path fill="#ebbf70" d="M0 248Q198 131 413 193L720 170V360H0Z"/>
    {repeat(8,i=>tree(24+i*93,197+i%3*7,.2+i%3*.07,true))}
    <path fill="#a36c4c" d="M144 360Q166 273 341 240Q441 227 383 183L414 183Q534 242 442 280L502 360Z"/>
    {repeat(10,i=>{
      const y = 186+i*7+i*i*1.35
      const x = 400+Math.sin(i*.54)*51-i*5
      const w = 23+i*i*1.74
      return <g><path fill="#8c6856" d={`M${x-w} ${y}h${2*w}v${10+i*2}h-${2*w}Z`}/>
        <path fill={i%2?'#dac7a6':'#f4dfb6'} d={`M${x-w} ${y+6+i}l14 -${6+i}h${2*w-28}l14 ${6+i}Z`}/>
        <path stroke="#a3836d" d={`M${x+w*(i%3-1)*.48} ${y}l2 ${5+i}`}/></g>
    })}
    {tree(146,223,.73,true)}{tree(37,332,1.47,true)}{tree(626,293,1.12,true)}{tree(742,299,1.47,true)}
    {stamp(285,103,.74,gulls)}
    {repeat(30,i=>maple(i*83%720,258+i*23%106,.09+.09*(i%4),i*59,i%2?'#e0542c':'#ff972d'))}
    {maple(214,119,.59,28,'#d94d2b')}{maple(487,161,.38,59,'#ff8c25')}{maple(593,325,1.05,59,'#c9402b')}
  </>
}

function boot(x:number, y:number, color:string, angle:number) {
  return stamp(x,y,1,<>
    <path d="M-39-128H36L32-55Q32-45 69-39Q89-34 87-11Q76 8-38 0Z" fill={color}/>
    <path d="M-38-10Q36-5 88-15L89 0Q42 13-38 5Z" fill="#384b58"/>
    <path d="M-43-128H40V-112H-43Z" fill="#f9c54c"/>
    <path d="M-25-101V-44M52-31L66-26" stroke="#fff4ca" opacity=".62" strokeWidth="7" fill="none"/>
    {blossom(4,-78,15,'#fffae7')}
  </>,angle)
}

export function Road() {
  return <>
    {stamp(348,64,.77,sun)}
    <path d="M0 102Q165 59 365 101Q594 61 720 104V360H0" fill="#9cba8a"/>
    <path d="M322 97L-133 360H898L399 97Z" fill="#b2c4c0"/>
    <path d="M315 104L-114 360M402 104L884 360M57 222H657M350 98L319 360M235 152H486" stroke="#7e948f" strokeWidth="3" fill="none"/>
    {repeat(5,i=><>{tree(279-i*75,109+i*i*13,.25+i*.26,true)}{tree(449+i*75,109+i*i*13,.25+i*.26,true)}</>)}
    <ellipse cx="364" cy="288" rx="264" ry="39" fill="#80afb8"/>
    <path d="M144 283h71M519 299h83M214 311h118M342 265h117M200 276h33" stroke="#e1f4df" strokeWidth="4"/>
    {repeat(33,i=>maple(57+i*139%625,132+i*47%231,.13+i%5*.085,i*48,i%2?'#f2ae27':'#f5cf55'))}
    {boot(304,248,'#b54335',-8)}{boot(421,295,'#e95e3c',7)}
    {maple(158,303,1.02,-33,'#ffba2e')}{maple(626,271,.83,72,'#ffd249')}{maple(514,119,.49,49,'#f9ae27')}
    {repeat(13,i=><path d={`M${115+i*43} ${149+i*47%187}v12m-6-6h12`} stroke="#fff9ec" strokeWidth="3"/>)}
  </>
}

function waves(y:number, night=false) {
  return <>
    <path fill={night?'#21446b':'#56baba'} d={`M0 ${y}H720V360H0Z`}/>
    {repeat(65,i=><path d={`M${i*127%720} ${y+7+(i*31%(350-y))}q18 -4 ${13+i%4*11} 0`} strokeWidth={i%4+1}
      fill="none" stroke={night?['#91b6d5','#51b5b4','#386a91'][i%3]:'#edffed'} opacity=".55"/>)}
  </>
}

function fish(x:number, y:number, size:number, color:string, flip=false) {
  return stamp(x,y,size,<g transform={flip?'scale(-1 1)':undefined}>
    <path d="M-11-21L14-51L25-17M-14 18L11 42L23 16M-33 0L-69-28Q-62 0-69 28Z" fill="#e26d39"/>
    <path fill={color} d="M-46 0Q-8-57 40-13L52 0Q19 41-18 25Z"/>
    <path d="M20-26Q4-4 19 22M-10-27Q-24-4-10 26" stroke="#fffbdf" strokeWidth="10" opacity=".9" fill="none"/>
    <circle cx="31" cy="-4" r="7" fill="#fff"/><circle cx="33" cy="-4" r="4" fill="#213947"/>
    <path d="M2 3Q-13-4-28 7Q-15 25 2 3" fill="#c35435" opacity=".68"/>
  </g>)
}

function coral(x:number, y:number, size:number, color:string) {
  return stamp(x,y,size,<g stroke={color} fill="none">
    <path strokeWidth="16" d="M0 4Q-11-39 0-65L-5-98M-3-32Q-44-43-41-73M-2-51Q36-48 36-95"/>
    <path strokeWidth="10" d="M-36-54L-65-63M-3-79L17-98M31-66Q59-68 64-89M-6-20L27-27L40-44M-40-84L-33-96"/>
  </g>)
}

export function Sea() {
  return <>
    {stamp(535,57,.92,sun)}{stamp(314,83,.65,cloud)}{stamp(94,50,.6,gulls)}
    <path fill="#4b9680" d="M0 98Q60 86 136 60Q176 40 218 77L277 92L380 99Z"/>
    <path fill="#ffdfa4" d="M0 99Q170 79 388 99V109H0Z"/>
    {tree(165,74,.21)}{tree(203,83,.17)}{waves(99)}
    <path d="M0 139Q110 106 294 138T720 119V360H0Z" fill="#159da9"/>
    <path d="M0 228Q137 136 337 205T720 166V360H0Z" fill="#13799b"/>
    <path d="M0 198Q192 312 357 258T720 247V360H0Z" fill="#145874"/>
    <path d="M174 107H254L136 325H28ZM286 107H316L235 300H192ZM552 107H630L507 343H360Z" opacity=".18" fill="#baffdc"/>
    <path d="M0 259Q130 346 366 312T720 280V360H0Z" fill="#317673"/>
    {repeat(22,i=><ellipse cx={i*149%735} cy={339-i*33%45} rx={25+i%5*4} ry={17+i%4*4} fill={i%2?'#22556a':'#21465d'}/>)}
    {coral(94,337,1.29,'#f47d6b')}{coral(169,352,.82,'#ffba73')}{coral(625,313,1.42,'#f29278')}{coral(555,361,.88,'#db6a7e')}
    {fish(284,202,1.26,'#ffb82d')}{fish(465,246,.87,'#ff8350',true)}{fish(392,276,.56,'#f5c852',true)}
    {repeat(19,i=><circle cx={i*49%562+65} cy={119+i*73%204} r={2+i%5} fill="none" stroke="#dcfffd" strokeWidth="2" opacity=".64"/>)}
    {blades(23,360,2.8,'#98bb62')}{blades(685,360,3.7,'#96c575')}
  </>
}

function boat(x:number, y:number, size:number, night=false) {
  return stamp(x,y,size,<>
    <path d="M-84-24H98L77 0H-56Z" fill={night?'#1b252f':'#984834'}/>
    <path d="M-82-23L-75-16H92L98-23" fill={night?'#c69755':'#e57e44'}/>
    <path d="M-70-25V-56H72V-25Z" fill="#fff3d1"/>
    <path d="M-76-55L-66-62H72L80-55Z" fill="#217365"/>
    {repeat(9,i=><rect x={-65+i*15} y="-51" width="11" height="15" rx="1.5" fill={night?'#f9af49':'#326177'}/>)}
    <path d="M-70-34H72V-25H-70Z" fill="#237862"/>
    <path d="M-38-62V-75H-4V-62M37-62V-75H51V-62" fill="#395862"/>
    <path d="M20-62V-98M20-86L-58-62M20-86L67-62" stroke={night?'#eee5b9':'#415a61'} strokeWidth="2" fill="none"/>
    <path d="M20-96L44-90L20-84Z" fill="#ed5e3d"/>
    <path d="M-120 4Q-76-2-18 4T98 1M-68 12H4M35 14H57" stroke="#eefbf3" strokeWidth="3" fill="none"/>
  </>)
}

export function Town() {
  return <>
    {stamp(543,73,.89,sun)}{stamp(412,110,.83,cloud)}{stamp(586,68,.74,gulls)}{hills}
    {waves(177)}
    {repeat(7,i=>stamp(i*43,194-i%3*14,1,<>
      <path d="M0 0V-62H56V0Z" fill={i%2?'#fdd49f':'#fff1ce'}/>
      <path d="M-6-62L12-83H48L62-62Z" fill={i%2?'#d66b39':'#ad4c3b'}/>
      {repeat(2,j=><rect x={9+j*23} y="-49" width="12" height="18" fill="#426a70"/>)}
      <rect x="18" y="-23" width="21" height="23" fill="#976446"/>
    </>))}
    <path d="M0 187L329 177L339 194L0 234" fill="#936548"/>
    {boat(413,280,1.04)}{boat(629,213,.51)}
    <path fill="#efc889" d="M0 224Q189 252 271 299Q303 318 720 334V360H0Z"/>
    <path fill="none" stroke="#fff6d7" strokeWidth="7" d="M0 223Q187 245 272 297Q319 326 720 332"/>
    {tree(40,280,1.36)}{tree(204,140,.63)}
    {repeat(54,i=>blossom(i*61%289,4+i*37%(i%2?112:72),7+i%4*2,i%2?'#f05232':'#f77d38'))}
    {blades(117,336,1.85)}{blades(33,317,2.1)}
    {repeat(8,i=>blossom(20+i*27,311+i*19%52,11,i%2?'#ec6441':'#fb8758'))}
  </>
}

function flowerChild(x:number,y:number,size:number,color:string,angle:number) {
  return stamp(x,y,size,<>
    <g fill="none" stroke="#335f4c" strokeWidth="6">
      <path d="M-8-24L-17 4L-29 4M11-25L20-4L34-12M-10-60Q-48-42-57-77M10-60Q39-47 52-76"/>
    </g>
    <path d="M-11-67Q-16-43-38-24Q-5-9 36-25Q15-44 12-67Z" fill={color}/>
    <path d="M-25-70Q-24-50 0-57Q25-48 25-70Z" fill="#226853"/>
    {blossom(0,-101,36,color,true)}
  </>,angle)
}

export function Flowers() {
  return <>
    {stamp(400,80,.83,sun)}
    {repeat(3,i=><path d={`M${47+15*i} 200Q362 ${-146+42*i} ${684-i*15} 193`}
      stroke={['#fa9171','#ffde75','#75c7b1'][i]} strokeWidth="14" opacity=".56" fill="none"/>)}
    {stamp(-30,87,1.4,cloud)}{stamp(510,83,1.4,cloud)}{hills}
    <g stroke="#f1fdf3" opacity=".8" strokeWidth="3">{repeat(25,i=><path d={`M${i*101%710} ${23+i*29%156}l-7 12`}/>)}</g>
    {meadow()}{tree(40,230,.74)}{tree(704,249,.9)}
    {repeat(3,i=><ellipse cx={190+i*170} cy="291" rx="59" ry="10" fill="#355e50" opacity=".4"/>)}
    {flowerChild(189,272,1.02,'#fff8e7',-13)}{flowerChild(359,258,1.32,'#f56557',8)}{flowerChild(525,278,1.03,'#ffae44',15)}
    {repeat(8,i=>blades(45+i*92,366,1+i%3*.56))}
    {blossom(99,328,19,'#ffc267')}{blossom(621,348,23,'#ef8266')}
  </>
}

function bamboo(x:number, size:number, lean:number) {
  return stamp(x,360,size,<>
    {repeat(6,i=><g>
      <rect x="-10" y={-84*i-82} width="19" height="80" rx="5" fill="#397860"/>
      <path d={`M-4 ${-i*84-77}v69`} stroke="#97b970" strokeWidth="4"/>
      <path d={`M-11 ${-i*84-2}h22`} stroke="#30594a" strokeWidth="4"/>
    </g>)}
    {repeat(3,i=><g transform={`translate(0 ${-163-97*i}) scale(${i===1?-1:1} 1)`}>
      <path d="M0 0Q37-47 101-40" stroke="#36644b" fill="none" strokeWidth="3"/>
      {repeat(6,j=><path d="M0 0Q30-17 69 8Q29 12 0 0" fill={j%3?'#28614f':'#68a25b'}
        transform={`translate(${24+j*13} ${-21-j*4}) rotate(${j%2?41-j*4:-42+j*4})`}/>)}
    </g>)}
  </>,lean)
}

export function Music() {
  return <>
    {stamp(376,102,1,sun)}{hills}{meadow()}
    <path d="M350 201Q607 211 428 265T569 360H137Q104 297 344 260T325 201" fill="#74c8c4"/>
    <path d="M351 209Q529 222 364 256T282 344M438 240Q252 292 434 339" fill="none" stroke="#e0f4d9" strokeWidth="7"/>
    {repeat(18,i=><ellipse cx={i%2?489+i*12:210-i*12} cy={265+i*31%100} rx={12+i} ry={7+i*.76} fill={i%3?'#577d6c':'#6e9480'}/>)}
    {bamboo(24,1.2,4)}{bamboo(86,.91,11)}{bamboo(175,.86,-6)}
    {bamboo(684,1.2,-12)}{bamboo(556,.86,7)}{bamboo(670,.9,4)}
    {repeat(3,i=><path d={`M131 ${180+i*16}C249 68 429 ${246+i*24} 600 ${103+i*17}`} stroke="#fffde4" strokeWidth="2.6" opacity=".85" fill="none"/>)}
    {repeat(5,i=>stamp(211+i*63,158+Math.sin(i*.96)*39,.7+i%2*.38,
      <g fill={i%2?'#df7146':'#1c665c'}>
        <ellipse rx="12" ry="8"/><path d="M7 0V-45Q17-54 33-40L35-25Q25-35 13-32V0Z"/>
      </g>,i%2?17:-8))}
    {blades(93,344,1.7)}{blades(544,341,2)}
    {blossom(74,329,13,'#fed05f')}{blossom(608,340,15,'#fff5ce')}
  </>
}

function tower(x:number, y:number, size:number) {
  return stamp(x,y,size,<>
    <rect x="-29" y="-104" width="58" height="105" fill="#ffe6bd"/>
    <path fill="#ecba86" d="M12-104H29V0H12Z"/>
    <path d="M0-166V-203" stroke="#624968" strokeWidth="3"/>
    <path d="M0-203L36-194L0-184Z" fill="#e65347"/>
    <path d="M-41-101L0-178L41-101Z" fill="#905e92"/>
    <path d="M-41-101L0-178L6-101Z" fill="#bf83a4"/>
    <path d="M-9-53V-78A9 9 0 0 1 9-78V-53Z" fill="#52617b"/>
  </>)
}

export function FairyTale() {
  return <>
    {stamp(119,76,.8,sun)}{stamp(42,125,1.25,cloud)}{stamp(492,91,.92,cloud)}{hills}
    {tower(347,204,.94)}{tower(259,196,.74)}{tower(444,199,.77)}
    <path fill="#ffcf92" d="M254 204V131H290V142H313V131H366V142H394V131H448V212Z"/>
    <path fill="#935252" d="M324 216V176A23 23 0 0 1 370 176V216Z"/>
    {meadow()}
    <path d="M342 206Q486 215 383 253T459 360H210Q162 299 332 253T342 206" fill="#f2d493"/>
    <ellipse cx="150" cy="309" rx="91" ry="12" fill="#497b58"/>
    {stamp(154,214,.96,<>
      <path d="M0-72Q-1-117 24-115T33-97Q27-90 19-99" stroke="#705038" strokeWidth="7" fill="none"/>
      <path d="M0-84Q-43-112-56-81Q-46-59 0-84" fill="#256952"/>
      <path d="M0-80C-45-81-48-24-19-15C-96 16-75 96 0 96C76 96 89 17 19-15C52-28 42-79 0-80Z" fill="#faac30"/>
      <path d="M-22-57Q-31-47-23-38M-23 11Q-55 26-41 55" fill="none" stroke="#ffe48a" strokeWidth="12"/>
      <path d="M-26-17H25L28-5H-27Z" fill="#dd5132"/>
      <path d="M18-12Q72-33 76 7L36-1L60 35Q32 29 18-12" fill="#de4e45"/>
    </>,-18)}
    {stamp(551,287,1,<g>
      <ellipse rx="95" ry="13" cy="20" fill="#477e52"/>
      <path d="M-26-15L-41 16M27-12L42 16" stroke="#8cb957" strokeWidth="21"/>
      <path d="M-61-7L-85-28L-85-45" stroke="#9fc55a" fill="none" strokeWidth="25"/>
      <circle cx="-88" cy="-49" r="30" fill="#bad56a"/><circle cx="-98" cy="-56" r="5" fill="#233938"/>
      <path d="M-114-38Q-101-29-96-41" stroke="#45533b" strokeWidth="3" fill="none"/>
      <path d="M-71-6A71 66 0 0 1 71-6Z" fill="#296953"/>
      <path d="M-67-13A67 55 0 0 1 67-13Z" fill="#539b59"/>
      <path d="M-71-10H71M-32-10L-24-42L-40-55M32-10L24-42L40-55M-24-42H24" stroke="#e4ce77" strokeWidth="6" fill="none"/>
    </g>)}
    {repeat(12,i=>stamp(37+i*59,62+i*31%164,.4+i%3*.3,<path fill="#fff9bc" d="M0-20Q2-2 14 0Q2 1 0 20Q-1 1-14 0Q-2-2 0-20"/>))}
  </>
}

export function Harbour() {
  return <>
    {repeat(69,i=><circle cx={i*127%718} cy={10+i*59%145} r={.7+i%3*.61} fill="#ffefd3"/>)}
    <circle cx="543" cy="68" r="47" fill="#fff9c7" opacity=".13"/><circle cx="543" cy="68" r="30" fill="#ffe8b1"/>
    <path d="M0 126Q123 54 220 148T452 124Q504 112 583 154T720 105V222H0Z" fill="#433f6c"/>
    {repeat(24,i=>{
      const height=54+i*37%101
      return <g transform={`translate(${i*31-6} ${216-height})`}>
        <rect width={27+i%5} height={height} fill={['#293450','#314569','#172f50'][i%3]}/>
        {repeat(Math.floor(height/11),j=><path d={`M6 ${j*11+5}h18`} strokeDasharray="4 3" strokeWidth="4"
          opacity={j%4?.96:.32} stroke={['#ffba60','#ffeeb2','#7ddbea','#ef8188'][(i+j)%4]}/>)}
      </g>
    })}
    <path fill="#1d324e" d="M143 212V86L194 39V212Z"/>
    <path d="M143 86L194 39V211L143 165L194 118L143 86V165M194 118L170 65M187 44V16M194 42V13" stroke="#ffe6b5" strokeWidth="3" fill="none"/>
    <path d="M385 212V64Q413 20 441 64V212Z" fill="#1a3854"/>
    {repeat(6,i=><path stroke="#76dbec" opacity=".85" strokeWidth="3" d={`M${393+i*8} ${65-Math.sin(i*.61)*17}V212`}/>)}
    {waves(214,true)}
    {repeat(30,i=><path d={`M${6+i*24} 214l-6 ${56+i*7%76}`} stroke={['#ffba60','#ffeeb2','#7ddbea','#ef8188'][i%4]}
      strokeDasharray="3 8 6 5" strokeWidth={i%2?7:12} opacity={i%3?.59:.34}/>)}
    {boat(333,307,1.33,true)}
    <path fill="#132944" d="M0 317H67V334H0ZM0 294H14V360H0ZM42 299H58V360H42Z"/>
  </>
}

function childFace() {
  return <>
    <circle r="36" fill="#ffd2a1"/>
    <path fill="#352f32" d="M-35 9Q-54-29-12-42Q42-51 37 2L22-19Q11-8-12-8L-7-16Q-17-10-31-9Z"/>
    <circle cx="-4" cy="-48" r="17" fill="#352f32"/>
    <path d="M-19-40L11-43" stroke="#ce543e" strokeWidth="6"/>
    <circle cx="-14" cy="2" r="3.4" fill="#34242a"/><circle cx="15" cy="2" r="3.4" fill="#34242a"/>
    <ellipse cx="3" cy="15" rx="4" ry="5" fill="#914834"/>
    <circle cx="-23" cy="11" r="5" fill="#f4a180"/><circle cx="24" cy="11" r="5" fill="#f4a180"/>
  </>
}

export function Courtyard() {
  return <>
    {stamp(155,78,1,sun)}{hills}
    <rect y="89" width="720" height="174" fill="#f7e5bc"/>
    <path fill="#505763" d="M0 51Q329 90 720 41V78Q277 115 0 81Z"/>
    <path d="M0 73Q238 102 720 66" stroke="#82888d" strokeWidth="12" strokeDasharray="10 6" fill="none"/>
    {tree(20,262,1.09)}{bamboo(696,.93,-8)}
    <path d="M0 252L720 239V360H0Z" fill="#c5b493"/>
    <path d="M0 291L720 278M145 360L206 248M545 243L581 360" stroke="#ad9d80" strokeWidth="3"/>
    <ellipse cx="446" cy="321" rx="226" ry="24" fill="#938469"/>
    <path d="M383 141Q336 244 408 317Q477 339 558 316Q622 227 575 139Z" fill="#90513c"/>
    <path d="M402 151Q375 244 420 303Q470 326 518 307Q552 237 537 157Z" fill="#b77147"/>
    <path d="M375 180Q475 214 590 179M372 196Q481 229 593 194" stroke="#e9ae69" fill="none" strokeWidth="6"/>
    <ellipse cx="478" cy="141" rx="111" ry="27" fill="#6e4136"/>
    <ellipse cx="478" cy="144" rx="100" ry="18" fill="#73bec3"/>
    {stamp(486,130,.87,childFace(),-9)}
    <path d="M374 148Q473 185 582 145" stroke="#93533d" strokeWidth="15" fill="none"/>
    <path d="M437 150v13M539 149v13" stroke="#fdc493" strokeWidth="15"/>
    <path d="M407 245L424 210L430 243L479 232L448 261L463 284L406 279L393 299L387 270L362 249Z" fill="#562f2c"/>
    <path d="M407 245L389 226L397 220L372 197M450 256L499 261L493 278L542 296" fill="none" stroke="#562f2c" strokeWidth="4"/>
    <path d="M415 248Q343 219 294 314Q254 315 203 346Q408 369 613 339Q458 326 431 280Z" fill="#68c2c9"/>
    <path d="M408 260Q352 233 316 313M417 265Q399 306 434 324M275 337H374M392 342H504" fill="none" stroke="#d6fbeb" strokeWidth="6"/>
    {repeat(9,i=><circle cx={271+i*21} cy={275+i*17%52} r={3+i%4} fill="#dcfff2"/>)}
    {stamp(219,189,1,<>
      <path d="M-8 53L-58 111H-46M17 48L36 112H49" fill="none" stroke="#323c4c" strokeWidth="20"/>
      <path d="M-17-27Q-31 9-66 63L43 78L21-26Z" fill="#297b78"/>
      <path d="M-19-29L11 9L31-13M-32 15L27 23" fill="none" stroke="#fcd574" strokeWidth="10"/>
      <path d="M7-9L52 13L86-2M-13-2L33 36L70 24" stroke="#3b9790" strokeWidth="24" fill="none"/>
      <path d="M70 24L106 13M85-3L105 5" stroke="#ffc590" strokeWidth="15"/>
      {stamp(4,-58,1,childFace(),14)}
      <path d="M99 22L89 3L105-15L127-11L137 10L119 28Z" fill="#515d5b"/>
      <path d="M90 2L105-15L127-11L113 5Z" fill="#a7aea1"/>
      <path d="M139-2L152-18M144 7L166 1M141 16L154 26" stroke="#fff3ad" strokeWidth="5"/>
    </>)}
    {blades(67,314,1.8)}{blades(650,346,2)}
  </>
}

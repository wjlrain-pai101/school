import { useId } from 'react'
import type { IllustrationId } from '../../types/review'
import {
  Autumn, Courtyard, FairyTale, Flowers, Harbour, Lianhua, Music, Road, Sea, Town,
} from './scenes'

function Guide() {
  return <g fontFamily="KaiTi, STKaiti, Microsoft YaHei, sans-serif" textAnchor="middle" fill="#243e3e">
    {[
      ['改正号', '圈出错字', '引线写对字', '雨停了。'],
      ['增补号', '对准缺字处', '在上方补写', '我有本书。'],
      ['删除号', '圈住多余字', '收笔向上勾', '花开了。'],
    ].map(([label, first, second, answer], i) =>
      <g key={label} transform={`translate(${120+i*240} 0)`}>
        <rect x="-111" y="10" width="222" height="340" rx="18" fill="#fffdf5" stroke="#decfab" strokeWidth="2"/>
        <rect x="-79" y="26" width="158" height="47" rx="23" fill="#206c60"/>
        <text y="60" fontSize="32" fill="white">{label}</text>
        <path d="M-98 196H98M-98 150H98" stroke="#c8d7cd" strokeDasharray="6 4"/>
        <text y="232" fontSize="26">{first}</text>
        <text y="265" fontSize="26">{second}</text>
        <path d="M-94 282H94" stroke="#c8d7cd" strokeWidth="2"/>
        <text y="327" fontSize="30" fill="#1a6c58">{answer}</text>
      </g>)}
    <g fontSize="36">
      <text x="126" y="185">雨亭了。</text>
      <text x="366" y="185">我本书。</text>
      <text x="606" y="185">花开了了。</text>
      <g fill="#c13126" fontWeight="bold">
        <text x="150" y="119">停</text>
        <text x="330" y="121">有</text>
      </g>
    </g>
    <g stroke="#c13126" strokeWidth="4.5" fill="none">
      <ellipse cx="108" cy="172" rx="19" ry="21"/>
      <path d="M117 153L133 128H170"/>
      <path d="M306 130H354M315 130L330 160L345 130"/>
      <path d="M659 160C647 143 623 146 622 171C621 204 670 197 661 163Q648 133 673 113Q684 106 684 120"/>
    </g>
  </g>
}

interface Scene {
  label: string
  paint: () => React.JSX.Element
  sky: string
  light: string
}

export const SCENES: Record<IllustrationId, Scene> = {
  'lianhua-mountain': { label: '莲花山的草地上，孩子放飞了风筝', paint: Lianhua, sky: '#86d2db', light: '#ffecc3' },
  'autumn-maple': { label: '红枫掩映的山间石阶', paint: Autumn, sky: '#afd5d5', light: '#ffe2aa' },
  'golden-road': { label: '雨靴踏过铺满梧桐叶的水泥道', paint: Road, sky: '#a1cdd2', light: '#fff0c9' },
  'xisha-sea': { label: '西沙群岛的浅滩、珊瑚和热带鱼', paint: Sea, sky: '#80cddc', light: '#fff5c7' },
  'coastal-town': { label: '凤凰花下，渔船驶过海滨小城', paint: Town, sky: '#98d3df', light: '#ffe7b7' },
  'flower-school': { label: '阵雨过后，花孩子在草地上跳舞', paint: Flowers, sky: '#94c9cd', light: '#ffefc7' },
  simaguang: { label: '庭院里，司马光持石击瓮救人', paint: Courtyard, sky: '#a9d5d7', light: '#ffe6b6' },
  'nature-music': { label: '风穿竹林，小溪的歌声化成音符', paint: Music, sky: '#83c5bc', light: '#fff3c1' },
  'fairy-tale': { label: '童话城堡前的宝葫芦和小乌龟', paint: FairyTale, sky: '#b9b3e0', light: '#ffdfbf' },
  'hongkong-night': { label: '维多利亚港灯火璀璨，渡轮划开灯影', paint: Harbour, sky: '#162445', light: '#99608a' },
  'proofread-guide': { label: '修改符号示例，改正错字、增补漏字、删除多余字', paint: Guide, sky: '#f2e6c9', light: '#fff5e1' },
}

export function Drawing({ id }: { id: IllustrationId }) {
  const { paint: Paint, sky, light, label } = SCENES[id]
  const uid = id + useId()
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 360" preserveAspectRatio="xMidYMid slice" width="1440" height="720"
    style={{ display: 'block', width: '100%', height: 'auto' }} role="img" aria-label={label}
    strokeLinecap="round" strokeLinejoin="round">
    <title>{label}</title>
    <defs>
      <linearGradient id={`${uid}-sky`} x2="0" y2=".63">
        <stop stopColor={sky}/><stop offset="1" stopColor={light}/>
      </linearGradient>
      <pattern id={`${uid}-paper`} width="43" height="31" patternUnits="userSpaceOnUse">
        <path d="M4 7l6-2m2 20 4-1m17-9 6-1" stroke="#fffae1" opacity=".21"/>
        <circle cx="22" cy="14" r="1.2" opacity=".07" fill="#674537"/>
        <circle cx="36" cy="29" r="1" opacity=".26" fill="white"/>
      </pattern>
    </defs>
    <rect width="720" height="360" fill={`url(#${uid}-sky)`}/>
    <Paint/>
    {id !== 'proofread-guide' && <rect width="720" height="360" fill={`url(#${uid}-paper)`}/>}
  </svg>
}

export function SceneIllustration({ id, className, caption }: {
  id: IllustrationId
  className?: string
  caption?: string
}) {
  return <figure className={className}>
    <Drawing id={id}/>
    {caption && <figcaption>{caption}</figcaption>}
  </figure>
}


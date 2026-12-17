import {useId} from 'react'
import {mix} from './ink'

const shapes=[
  'M22 23 Q22 30 15 33 C-5 43 4 67 26 67 C48 67 57 43 37 33 Q30 30 30 23Z',
  'M21 22 Q21 28 14 35 L5 55 Q1 66 14 66 H38 Q51 66 47 55 L38 35 Q31 28 31 22Z',
  'M21 22 L21 31 Q9 33 9 40 L9 59 Q9 66 16 66 H36 Q43 66 43 59 V40 Q43 33 31 31 V22Z',
  'M22 22 Q22 29 14 32 C-3 38 8 59 20 66 Q26 70 32 66 C44 59 55 38 38 32 Q30 29 30 22Z',
  'M21 22 L21 31 L5 42 L9 59 L20 67 H32 L43 59 L47 42 L31 31 L31 22Z',
]
export function Bottle({index,color}:{index:number;color:string}){
  const id=useId()
  const rim=mix(color,'#513A30',.51),p=shapes[index]
  return <svg viewBox="0 0 52 74" aria-hidden="true" className="bottle">
    <defs>
      <clipPath id={id}><path d={p}/></clipPath>
      <linearGradient id={id+'a'} x1="0" y1="0" x2="0.8" y2="1">
        <stop stopColor="#fff"/><stop offset=".45" stopColor={mix(color,'#fffbea',.41)}/>
        <stop offset="1" stopColor={color}/>
      </linearGradient>
    </defs>
    <ellipse cx="26" cy="67" rx="19" ry="3" fill="#886128" opacity=".15"/>
    <path d="M18 9 L34 9 L32 21 H20Z" fill="#D99657" stroke="#915A32" strokeWidth="1.6"/>
    <ellipse cx="26" cy="9" rx="8" ry="3.2" fill="#F6C481" stroke="#925D36" strokeWidth="1.5"/>
    <path d={p} fill="#FFFEF4"/>
    <g clipPath={'url(#'+id+')'}>
      <path d="M0 38 Q13 34 26 39T52 38 V74H0Z" fill={'url(#'+id+'a)'}/>
      <path d="M0 42Q13 47 26 40T52 40 V74H0" opacity=".54" fill={color}/>
      <path d="M41 35 Q51 58 30 65" stroke={rim} strokeWidth="6" opacity=".2" fill="none"/>
      <path d="M25 42Q27 50 33 51Q27 52 25 60Q23 52 17 51Q23 50 25 42" fill="#FFFBD5"/>
      <g fill="#FFF"><circle cx="34" cy="44" r="2.5"/><circle cx="17" cy="57" r="1.8"/></g>
      <path d="M17 35 Q10 40 12 47" fill="none" stroke="#FFF" strokeWidth="4" strokeLinecap="round"/>
    </g>
    <path d={p} fill="none" stroke={rim} strokeWidth="1.7"/>
    <rect x="16" y="18" width="20" height="6" rx="3" fill="#FFF8DF" stroke={rim} strokeWidth="1.6"/>
    <path d="M18 28 L34 30" stroke="#B88B46" strokeWidth="2" strokeLinecap="round"/>
    <circle cx="33" cy="30" r="3.2" fill="#FFD777" stroke="#A57839"/>
  </svg>
}

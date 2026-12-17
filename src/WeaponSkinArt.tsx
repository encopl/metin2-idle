import { useId } from 'react';
import { weaponSkinArtFor, type SkinMotif } from './game/weaponSkinArt';

// Prosty, autorski miecz w pionie (viewBox 64x64) z poświatą i motywem zależnym od nakładki.
function Motif({ motif, accent, glow }: { motif: SkinMotif; accent: string; glow: string }) {
  switch (motif) {
    case 'flame': case 'ember':
      return <g fill={accent} opacity=".9"><path d="M18 40c-4-6 1-9 2-14 3 3 6 6 4 14z"/><path d="M46 44c-4-6 1-9 2-14 3 3 6 6 4 14z"/></g>;
    case 'bolt':
      return <path d="M44 10 34 28h7l-8 16" fill="none" stroke={accent} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round"/>;
    case 'crown':
      return <path d="M22 14l5 6 5-8 5 8 5-6v9H22z" fill={accent}/>;
    case 'scale':
      return <g fill="none" stroke={accent} strokeWidth="1.6" opacity=".9"><path d="M26 24q6 4 12 0M26 31q6 4 12 0M26 38q6 4 12 0"/></g>;
    case 'eclipse':
      return <g><circle cx="46" cy="16" r="8" fill={accent}/><circle cx="49" cy="14" r="7" fill="#0b0912"/></g>;
    case 'axe':
      return <path d="M40 14c10 0 14 8 10 16-4-2-8-2-10 0z" fill={accent} stroke={glow} strokeWidth="1"/>;
    case 'frost':
      return <g stroke={accent} strokeWidth="1.8" strokeLinecap="round"><path d="M16 22v12M10 28h12M12 24l8 8M20 24l-8 8"/><path d="M50 36v10M45 41h10"/></g>;
    case 'web':
      return <g fill="none" stroke={accent} strokeWidth="1.2" opacity=".85"><path d="M12 14l20 18 20-18M32 32V8M18 26q14-6 28 0M22 20q10-4 20 0"/></g>;
    case 'venom':
      return <g fill={accent}><circle cx="20" cy="40" r="2.6"/><circle cx="44" cy="34" r="2"/><circle cx="24" cy="50" r="1.6"/></g>;
    case 'leaf':
      return <g fill={accent}><path d="M16 38c6-8 14-6 14-6-1 8-8 12-14 6z"/><path d="M48 24c-6-6-12-3-12-3 1 7 7 10 12 3z"/></g>;
    default:
      return <path d="M44 12l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill={accent} opacity=".9"/>;
  }
}

export function WeaponSkinArt({ skinId, size = 56, title }: { skinId?: string | null; size?: number; title?: string }) {
  const uid = useId().replace(/:/g, '');
  const art = weaponSkinArtFor(skinId);
  return (
    <svg className="weapon-skin-art" width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={title ?? 'Nakładka na broń'}>
      <defs>
        <radialGradient id={`g${uid}`} cx="50%" cy="45%" r="55%"><stop offset="0" stopColor={art.glow} stopOpacity=".55"/><stop offset="1" stopColor={art.glow} stopOpacity="0"/></radialGradient>
        <linearGradient id={`b${uid}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={art.blade[0]}/><stop offset="1" stopColor={art.blade[1]}/></linearGradient>
      </defs>
      <rect x="0" y="0" width="64" height="64" rx="12" fill="#14121a"/>
      <circle cx="32" cy="30" r="28" fill={`url(#g${uid})`}/>
      <Motif motif={art.motif} accent={art.accent} glow={art.glow}/>
      <path d="M32 6l5 6v26h-10V12z" fill={`url(#b${uid})`} stroke={art.glow} strokeWidth="1"/>
      <path d="M32 8v30" stroke="#ffffff" strokeOpacity=".45" strokeWidth="1"/>
      <rect x="23" y="38" width="18" height="4" rx="2" fill={art.accent}/>
      <rect x="29.5" y="42" width="5" height="10" rx="2" fill="#3b2a1c"/>
      <circle cx="32" cy="55" r="3" fill={art.accent}/>
    </svg>
  );
}

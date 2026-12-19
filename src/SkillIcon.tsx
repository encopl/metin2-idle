import { useSyncExternalStore } from 'react';
import { iconPackVersion, skillIconUrl, subscribeIconPack } from './game/iconPack';
import type { ClassSkill } from './game/classSkills';

/** Oryginalna ikona umiejętności z Metin2 (zapisana w grze). Ramka w stylu karty umiejętności. */
export function SkillIcon({ skill, size = 'md' }: { skill: Pick<ClassSkill, 'id' | 'name' | 'icon' | 'role'>; size?: 'sm' | 'md' | 'lg' }) {
  useSyncExternalStore(subscribeIconPack, iconPackVersion, iconPackVersion);
  const url = skillIconUrl(skill);
  return <span className={`skill-frame skill-frame-${size} ${skill.role}`} aria-hidden="true">
    {url ? <img src={url} alt="" draggable={false} loading="lazy" decoding="async" /> : <span className="skill-frame-fallback">{skill.icon}</span>}
  </span>;
}

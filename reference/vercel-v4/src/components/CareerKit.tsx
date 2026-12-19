import { earnedTools, TOOLS } from '../../shared/career';
import { SKILLS } from '../../shared/game';
import { useStore } from '../lib/store';
import { Icon, Progress } from './ui';

export function ToolKit({ compact = false }: { compact?: boolean }) {
  const me = useStore(state => state.me)!;
  const owned = earnedTools(me);
  return <div className={compact ? 'grid grid-cols-4 gap-2' : 'grid grid-cols-2 gap-3'}>{TOOLS.filter(tool => tool.id !== 'headset' || !compact).map(tool => <div key={tool.id} title={owned.includes(tool.id) ? `${tool.name} · owned` : tool.unlock} className={`flex items-center gap-2 rounded-md border border-line p-2 ${owned.includes(tool.id) ? 'bg-white' : 'bg-locked opacity-50'} ${compact ? 'flex-col text-center' : ''}`}>{tool.id === 'headset' ? <Icon name={tool.icon} size={26} className="text-primary" /> : <img src={`/assets/generated/tools/${tool.id}.webp`} alt="" className="h-9 w-9 object-contain" />}<div><p className="text-[11px] font-bold">{tool.name}</p>{!compact && <p className="text-[10px] text-text-tertiary">{owned.includes(tool.id) ? 'In your kit' : tool.unlock}</p>}</div></div>)}</div>;
}
export function SkillStats() {
  const skills = useStore(state => state.me?.skills ?? {});
  return <div className="space-y-3">{SKILLS.map(skill => <div key={skill.id}><div className="mb-1 flex justify-between text-caption"><span>{skill.name}</span><b>{skills[skill.id] ?? 0}/3</b></div><Progress value={(skills[skill.id] ?? 0)/3} /></div>)}</div>;
}

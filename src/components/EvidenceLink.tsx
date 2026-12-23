import { Link } from 'react-router-dom';
import type { Village, MigrationNodeRef } from '../types/wen';
import { coverage } from '../coverage.js';

export function EvidenceLink({ village, topic }: { village:Village; topic?:string }) {
  const supported = topic && coverage(village).complete.includes(topic);
  return <Link target="_blank" rel="noreferrer" className="inline-block py-1 text-xs text-accent underline underline-offset-4"
    to={'/villages/'+village.id+(topic?'?topic='+encodeURIComponent(topic):'')+'#sec-evidence'}>
    {topic ? topic+' · '+(supported?'查材料':'待核') : '查看考证'} ↗
  </Link>;
}


export function RouteEvidence({id,route}:{id:string;route:MigrationNodeRef}) {
  const items = [[id,route.findingItem,'本村'],[route.villageId,route.targetFindingItem,'关联村']] as const;
  return <>{items.map(([villageId,item,label])=>villageId && item &&
    <Link key={label} target="_blank" rel="noreferrer" className="block py-1 text-xs text-accent underline"
      to={'/villages/'+villageId+'?finding='+encodeURIComponent(item)+'#sec-evidence'}>
      {label}考证 · {item} ↗
    </Link>)}</>;
}

const fieldTopics:Record<string,string> = {
  所在地区:'村名区划', 宗祠:'宗祠', 堂号:'宗祠', 支脉:'世系', 所属支脉:'世系',
  开基祖:'世系', 开基或始迁祖:'世系', 世次依据:'世系', 迁入线索:'迁徙', 迁出线索:'迁徙',
  迁入记载:'迁徙', 迁出记载:'迁徙', 字辈:'字辈', 字辈与原注:'字辈', 起排:'字辈', 派行起排:'字辈', 字辈原注:'字辈',
};

export function FieldSource({v,label}:{v:Village;label:string}) {
  return fieldTopics[label] ? <div><EvidenceLink village={v} topic={fieldTopics[label]}/></div> : null;
}

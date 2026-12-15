import type { Village } from './types/wen'
import type { Person } from './kinship'
export const topics:string[]
export function coverage(v:Village):{score:number|null;missing:string[];pending:string[];complete:string[]}
export function hallMatches<T extends Pick<Person,'id'|'name'|'villageId'>>(v:Village,people:T[]):T[]
export function relatedRecords<T extends Pick<Person,'id'|'name'|'villageId'>>(v:Village,all:Village[],people:T[]):Village[]

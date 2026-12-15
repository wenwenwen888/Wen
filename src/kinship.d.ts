import type { Village, LineageDataset } from './types/wen'
export type Kind = 'fatherSon' | 'brothers' | 'greatGrandson'
interface Evidence { source: string; status: string }
export interface Person extends Evidence {
  id:string; name:string; note:string; villageId:string
  role?:string; aliases?:string[]; url?:string; routeUrl?:string; relatedVillageId?:string
}
export interface Family {
  people: Person[]
  relations: (Evidence & { from:string; to:string; kind:Kind })[]
}
export function validateFamily(data:Family, ids:Set<string>):void
export function relatives(data:Family,id:string):(Evidence & {person:Person; role:string; gap:number})[]
export function projectArchive(raw:Village[],base:LineageDataset):{villages:Village[];graph:LineageDataset}

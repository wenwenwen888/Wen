import type { Village } from './types/wen'
import type { Person } from './kinship'
export const topics:string[]
export function coverage(v:Village):{score:number|null;missing:string[];pending:string[];complete:string[]}
export function hallMatches<T extends Pick<Person,'id'|'name'|'villageId'>>(v:Village,people:T[]):T[]
export function relatedRecords<T extends Pick<Person,'id'|'name'|'villageId'>>(v:Village,all:Village[],people:T[]):Village[]
export function findingEvidence(v:Village, f:NonNullable<Village['findings']>[number]):{complete:string[];pending:string[];reason:string}
export function isOriginalArtifact(m:Village['images'][number]):boolean
export function evidenceStatus(cov:ReturnType<typeof coverage>):Village['verificationStatus']
export function residenceNote(cov:ReturnType<typeof coverage>):string

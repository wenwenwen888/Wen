import type { Village } from '../types/wen'
import type { Person } from '../kinship.js'
import type { RootQuery, RootVillageMatch } from './rootMatcher'
export function rankRoots(villages:Village[],people:Person[],query:RootQuery):RootVillageMatch[]
export function describeRootMatch(match:RootVillageMatch):{
  materials:{topic:string;status:string}[]
  checks:string[]
}

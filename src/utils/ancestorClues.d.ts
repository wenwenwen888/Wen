import type { Village } from '../types/wen'
import type { Family, Person } from '../kinship'

type Entry = { value:string; source:string }
interface Pair {
  a: Village
  b: Village
  common: {
    left: Person
    right: Person
    ancestor: Person
    steps: { text:string; source:string; status:string }[]
    direct: boolean
  }[]
  shared: Person[]
  names: {left:Entry;right:Entry}[]
}

export function ancestorClues(selected:Village[],family:Family):Pair[]
export function ancestorNotes(selected:Village[],family:Family):string[]

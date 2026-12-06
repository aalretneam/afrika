export type ChangelogKind = 'energy' | 'vts' | 'risk'

export interface ChangelogEvent {
  id: string
  date: string
  iso3: string[]
  kind: ChangelogKind
  text: { ru: string; en: string }
  sourceUrl?: string
}

export interface ChangelogFile {
  updated: string
  disclaimer: { ru: string; en: string }
  events: ChangelogEvent[]
}

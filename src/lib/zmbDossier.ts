import growthFile from '../data/zmb-wdi-real-growth.json'
import observations from '../data/observations.json'
import { buildZambiaDossier, type ZambiaDossier } from './zmbDossier.mjs'
import { rightsRegistry } from './rights'

export function zambiaDossierFor(iso: string): ZambiaDossier | null {
  return buildZambiaDossier({
    iso,
    observations,
    growthFile,
    registry: rightsRegistry,
  })
}

export type { ZambiaDossier }

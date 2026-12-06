import growthFile from '../data/drc-wdi-real-growth.json'
import loi from '../data/drc-loi-finances-2025.json'
import observations from '../data/observations.json'
import { buildDossierModel, type DossierModel } from './drcDossier.mjs'
import { rightsRegistry } from './rights'

export function dossierFor(iso: string): DossierModel | null {
  return buildDossierModel({
    iso,
    observations,
    growthFile,
    loi,
    registry: rightsRegistry,
  })
}

export type { DossierModel }

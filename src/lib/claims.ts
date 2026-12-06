import type { EconomyFact } from '../types'

/** Свой URL есть, и редактор не пометил тезис как неподтверждённый. */
export function isEstablishedFact(fact: EconomyFact): boolean {
  if (fact.factStatus === 'editorial') return false
  return Boolean(fact.sourceUrl?.trim())
}

/** Кадры, исследования и участие компаний без даты проверки. */
export function lacksCheckDate(item: { checkedAt?: string } | null | undefined): boolean {
  return !item?.checkedAt?.trim()
}

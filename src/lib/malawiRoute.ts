export const MALAWI_MAP_PATH = '/malawi'

export function isMalawiMapPath(pathname: string): boolean {
  return pathname === MALAWI_MAP_PATH || pathname === MALAWI_MAP_PATH + '/'
}

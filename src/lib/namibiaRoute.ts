export const NAMIBIA_MAP_PATH = '/namibia'

export function isNamibiaMapPath(pathname: string): boolean {
  return pathname === NAMIBIA_MAP_PATH || pathname === NAMIBIA_MAP_PATH + '/'
}

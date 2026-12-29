export const MOZAMBIQUE_MAP_PATH = '/mozambique'

export function isMozambiqueMapPath(pathname: string): boolean {
  return pathname === MOZAMBIQUE_MAP_PATH || pathname === MOZAMBIQUE_MAP_PATH + '/'
}

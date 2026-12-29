export const ANGOLA_MAP_PATH = '/angola'

export function isAngolaMapPath(pathname: string): boolean {
  return pathname === ANGOLA_MAP_PATH || pathname === ANGOLA_MAP_PATH + '/'
}

export const TANZANIA_MAP_PATH = '/tanzania'

export function isTanzaniaMapPath(pathname: string): boolean {
  return pathname === TANZANIA_MAP_PATH || pathname === TANZANIA_MAP_PATH + '/'
}

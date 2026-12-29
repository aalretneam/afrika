export const SOUTH_AFRICA_MAP_PATH = '/south-africa'

export function isSouthAfricaMapPath(pathname: string): boolean {
  return pathname === SOUTH_AFRICA_MAP_PATH || pathname === SOUTH_AFRICA_MAP_PATH + '/'
}

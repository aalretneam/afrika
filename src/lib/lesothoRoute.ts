export const LESOTHO_MAP_PATH = '/lesotho'

export function isLesothoMapPath(pathname: string): boolean {
  return pathname === LESOTHO_MAP_PATH || pathname === LESOTHO_MAP_PATH + '/'
}

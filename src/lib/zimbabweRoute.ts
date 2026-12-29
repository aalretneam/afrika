export const ZIMBABWE_MAP_PATH = '/zimbabwe'

export function isZimbabweMapPath(pathname: string): boolean {
  return pathname === ZIMBABWE_MAP_PATH || pathname === ZIMBABWE_MAP_PATH + '/'
}

export const BOTSWANA_MAP_PATH = '/botswana'

export function isBotswanaMapPath(pathname: string): boolean {
  return pathname === BOTSWANA_MAP_PATH || pathname === BOTSWANA_MAP_PATH + '/'
}

export const DRC_MAP_PATH = '/drc'

export function isDrcMapPath(pathname: string): boolean {
  return pathname === DRC_MAP_PATH || pathname === DRC_MAP_PATH + '/'
}

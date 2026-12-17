export const ZAMBIA_MAP_PATH = '/zambia'

export function isZambiaMapPath(pathname: string): boolean {
  return pathname === ZAMBIA_MAP_PATH || pathname === ZAMBIA_MAP_PATH + '/'
}

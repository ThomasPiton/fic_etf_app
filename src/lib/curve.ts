/** Linear interpolation on a yield curve; flat extrapolation outside the tenor range. */
export function interpolate(tenors: number[], yields: number[], maturity: number): number {
  if (tenors.length !== yields.length || tenors.length === 0) throw new Error('tenors and yields must be non-empty and the same length')
  if (maturity <= tenors[0]) return yields[0]
  const last = tenors.length - 1
  if (maturity >= tenors[last]) return yields[last]
  let k = 1
  while (tenors[k] < maturity) k++
  const w = (maturity - tenors[k - 1]) / (tenors[k] - tenors[k - 1])
  return yields[k - 1] + w * (yields[k] - yields[k - 1])
}

/** Solve A·x = b for a small square system by Gaussian elimination with partial pivoting. */
function solve(A: number[][], b: number[]): number[] | null {
  const n = b.length
  const M = A.map((row, i) => [...row, b[i]])
  for (let c = 0; c < n; c++) {
    let p = c
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r
    if (Math.abs(M[p][c]) < 1e-18) return null
    ;[M[c], M[p]] = [M[p], M[c]]
    for (let r = c + 1; r < n; r++) {
      const f = M[r][c] / M[c][c]
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]
    }
  }
  const x = new Array<number>(n).fill(0)
  for (let r = n - 1; r >= 0; r--) {
    let acc = M[r][n]
    for (let k = r + 1; k < n; k++) acc -= M[r][k] * x[k]
    x[r] = acc / M[r][r]
  }
  return x
}

/**
 * Rolling OLS with intercept: y = a + b1·x1 + ... over the last `window` points.
 * Returns, for each index, [a, b1, ...] or null when the window is incomplete or singular.
 * Uses running sums of X'X and X'y, so the cost is O(n·k²) whatever the window.
 */
export function rollingOls(y: number[], regressors: number[][], window: number): (number[] | null)[] {
  const n = y.length
  const k = regressors.length + 1
  if (regressors.some((x) => x.length !== n)) throw new Error('regressors must match y length')
  if (window < k + 1) throw new Error(`window must be at least ${k + 1}`)
  const row = (i: number) => [1, ...regressors.map((x) => x[i])]
  const XtX = Array.from({ length: k }, () => new Array<number>(k).fill(0))
  const Xty = new Array<number>(k).fill(0)
  const update = (i: number, sign: 1 | -1) => {
    const r = row(i)
    for (let a = 0; a < k; a++) {
      Xty[a] += sign * r[a] * y[i]
      for (let b = 0; b < k; b++) XtX[a][b] += sign * r[a] * r[b]
    }
  }
  const out: (number[] | null)[] = []
  for (let i = 0; i < n; i++) {
    update(i, 1)
    if (i >= window) update(i - window, -1)
    out.push(i >= window - 1 ? solve(XtX, Xty) : null)
  }
  return out
}

export function Methodology({ spreadsNote }: { spreadsNote: string }) {
  return (
    <article className="prose">
      <h2>Methodology</h2>
      <p>Each day, the total return of the ETF (price adjusted for distributions) is split into four pieces:</p>
      <pre className="formula">r(t) = carry(t) − D × Δy(t) − SD × ΔOAS(t) + residual(t)</pre>
      <ul>
        <li><b>Carry</b>: (y + OAS) of the previous day, accrued over the calendar days elapsed (/365).</li>
        <li><b>Rates</b>: −D × Δy, where y is the US Treasury yield interpolated linearly on the 2/5/7/10/20/30-year constant-maturity curve at a maturity equal to the ETF duration D.</li>
        <li><b>Spread</b>: −SD × ΔOAS, with SD the spread duration and OAS the credit spread of the relevant corporate index (credit ETFs only).</li>
        <li><b>Residual</b>: whatever is left. It captures index vs ETF basket mismatch, convexity, curve shape and, above all in stress, the ETF trading away from its NAV (premium / discount) when the underlying bonds are illiquid.</li>
      </ul>
      <p>The <b>empirical durations</b> tab estimates the sensitivities instead of imposing them: a rolling OLS of (total return − carry) on Δy and ΔOAS. The effective duration is −β, compared with the factsheet value.</p>
      <h3>Data</h3>
      <ul>
        <li>ETF prices: Yahoo Finance adjusted close (total return), daily.</li>
        <li>Treasury yields: FRED, series DGS2, DGS5, DGS7, DGS10, DGS20, DGS30.</li>
        <li>Credit spreads: {spreadsNote || 'see data/spreads.csv.'}</li>
        <li>Default durations: iShares factsheets (approximate, editable in the controls).</li>
        <li>Premium / discount: iShares daily NAV history vs Yahoo Finance unadjusted closes (LQD, HYG, TLT).</li>
      </ul>
      <p className="muted">Data is frozen in the repository; the site makes no external call. Charts use Highcharts under its free non-commercial licence.</p>
    </article>
  )
}

/** Interview note. Figures computed with factsheet durations on the frozen data (sums of daily contributions). */
export function Analysis() {
  return (
    <article className="prose">
      <h2>Analysis note: what the decomposition says</h2>

      <h3>1. March 2020: the residual is the liquidity story</h3>
      <p>
        From 14 February to 23 March 2020, LQD lost 11.9%. Rates <i>helped</i> (+7.2%, Treasury yields collapsed), spreads hurt (−11.1%),
        and the residual took another −8.3%. HYG lost 24.3%, with a −15.6% spread effect and a −12.8% residual.
        The worst single residual days were 19 March for LQD (−4.6%) and 16 March for HYG (−5.5%).
      </p>
      <p>
        That residual is mostly the ETF trading below its NAV: the underlying bonds were barely trading, NAVs were marked on stale
        quotes, and the ETF became the price-discovery venue. Reported discounts reached around 5% for LQD. When the Fed announced on
        23 March that its credit facilities would buy corporate bond ETFs, the residual reversed: LQD posted a +6.3% residual that day and
        +6.0% cumulated from 24 March to 30 April (+8.4% for HYG). A residual that mean-reverts after a policy shock is exactly what a
        discount closing looks like.
      </p>
      <p>
        Caveat: before December 2023 the spread series is a Moody's Baa proxy calibrated in a calm regime, which understates the March
        2020 widening for investment grade. Part of LQD's residual is therefore spread effect the proxy missed. The empirical durations tab
        shows the same thing from another angle: LQD's estimated spread sensitivity jumps to about 17 (vs 8 on the factsheet) in the
        window ending 30 April 2020.
      </p>

      <h3>2. 2022: a pure rate shock</h3>
      <p>
        In 2022 TLT lost 35.4%, almost entirely explained by rates (−36.2%), with a residual of only −2.3%. LQD lost 19.2%: rates −20.1%,
        carry +4.4%, spreads only −0.7%. Credit was not the problem in 2022; duration was. For an investment grade ETF, rate duration
        dominates spread duration as a risk factor in normal times.
      </p>

      <h3>3. Over the whole period: carry is not free in high yield</h3>
      <p>
        From 2019 to 2026, HYG's accrued carry (Treasury yield + OAS) adds up to +56.9% while its total return is +39.0%, leaving a residual
        of −16.9%, about −2% a year. That gap is mostly default and downgrade losses (an OAS is not an expected return) plus the 0.49%
        expense ratio. For Treasury ETFs the long-run residual stays small (IEF +1.4% over eight years), which validates the method.
      </p>

      <h3>4. What a trader takes away</h3>
      <ul>
        <li>In calm markets, rates and spreads explain most of a bond ETF's daily return; the ETF is a clean factor exposure.</li>
        <li>In stress, the ETF reprices faster than its basket. The residual measures how far the market price runs ahead of a stale NAV, and
          that gap is the opportunity for authorised participants and market makers who can create or redeem against the basket.</li>
        <li>Factsheet durations are not enough to hedge: empirical sensitivities move a lot in stress, so a rate hedge sized on the factsheet
          (e.g. with Treasury futures) leaves large unhedged credit and liquidity risk.</li>
      </ul>
    </article>
  )
}

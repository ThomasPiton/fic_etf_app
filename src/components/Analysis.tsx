/** Interview note. Figures computed with factsheet durations on the frozen data (sums of daily contributions). */
export function Analysis() {
  return (
    <article className="prose">
      <h2>Analysis note: what the decomposition says</h2>

      <h3>1. March 2020: what the residual really contains</h3>
      <p>
        From 18 February to 20 March 2020, LQD lost 19.5%. Rates <i>helped</i> (+5.6%, Treasury yields collapsed), spreads hurt (−10.7%),
        and the residual took −14.6%. Thanks to iShares' daily NAV history, that residual can be split in two
        (see the <i>Premium / discount</i> tab):
      </p>
      <ul>
        <li><b>The ETF trading below its NAV: −2.6%.</b> LQD went from par to a 2.8% discount on 20 March, and to 5.1% on 19 March, the
          widest of the period. That day was also the worst residual day (−4.6%). Daily, the residual and the change in premium move together
          (correlation 0.93 over the stress window, 0.83 since 2019): the ETF was the price-discovery venue while the bonds behind the NAV
          were marked on stale quotes.</li>
        <li><b>What the factor model missed against NAV: −12.0%.</b> Before December 2023 the spread series is a Moody's Baa proxy
          calibrated in a calm regime. It widened by 1.3 points over the period; the miss implies another 1.5 points at a spread duration of 8.2,
          about 2.8 points in total, close to the move of the actual ICE investment grade index (from about 1% to almost 4%).</li>
      </ul>
      <p>
        On 23 March the Fed announced that its credit facilities would buy corporate bond ETFs. LQD jumped from a 2.8% discount to a 2.9%
        premium in one day: +5.7 points of premium, most of that day's +6.3% residual. From 23 March to 30 April the residual recovered +12.3%,
        as the discount closed and spreads retraced.
      </p>
      <p>
        HYG tells a different story: its discount only reached 1.3% (20 March), so most of its −11.2% residual over the same window is the
        model missing the high yield spread move. The lesson for a trader: the discount is real and measurable, but a big residual is not
        automatically a liquidity signal; check it against NAV before reading it as one.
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

// highcharts-react-official ships CommonJS only; depending on the bundler's interop the
// default import can be the module object instead of the component. Unwrap it once here.
import Mod from 'highcharts-react-official'

type Component = typeof Mod
const unwrap = (m: unknown): Component => {
  const anyM = m as { default?: unknown; HighchartsReact?: unknown }
  if (typeof m === 'function' || (typeof m === 'object' && m !== null && '$$typeof' in m)) return m as Component
  return unwrap(anyM.HighchartsReact ?? anyM.default)
}

export default unwrap(Mod)

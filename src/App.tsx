import { Landing } from './pages/Landing'
import { Dashboard } from './pages/Dashboard'
import { useAppState } from './state/useAppState'
import { usePath } from './lib/router'

export default function App() {
  const store = useAppState()
  const path = usePath()
  if (path.startsWith('/app')) return <Dashboard store={store} />
  return <Landing store={store} />
}

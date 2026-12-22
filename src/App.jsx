// Application entry: wires the state/logic hook to the signed-out and signed-in screens.
import { usePortfolioApp } from './hooks/usePortfolioApp.js';
import AuthScreen from './components/AuthScreen.jsx';
import Dashboard from './components/Dashboard.jsx';

export default function App() {
  const ctx = usePortfolioApp();
  return ctx.currentUser ? <Dashboard ctx={ctx} /> : <AuthScreen ctx={ctx} />;
}

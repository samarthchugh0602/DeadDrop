import { useCallback, useEffect, useState } from 'react';
import { Layout } from './components/Layout';
import { LandingPage } from './pages/LandingPage';
import { ReceivePage } from './pages/ReceivePage';
import { SendPage } from './pages/SendPage';
import { ROUTE_PATHS, type Route } from './types/routes';

const PAGE_TITLES: Record<Route, string> = {
  home: 'DeadDrop — Send it. Grab it. Gone.',
  send: 'Send a file — DeadDrop',
  receive: 'Receive a file — DeadDrop',
};

function routeFromPath(pathname: string): Route {
  if (pathname.startsWith('/send')) return 'send';
  if (pathname.startsWith('/receive')) return 'receive';
  return 'home';
}

export default function App() {
  const [route, setRoute] = useState<Route>(() => routeFromPath(window.location.pathname));

  const navigate = useCallback((next: Route) => {
    const path = ROUTE_PATHS[next];
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setRoute(next);
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const handlePopState = () => setRoute(routeFromPath(window.location.pathname));
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    document.title = PAGE_TITLES[route];
  }, [route]);

  return (
    <Layout route={route} onNavigate={navigate}>
      {route === 'send' ? (
        <SendPage onNavigate={navigate} />
      ) : route === 'receive' ? (
        <ReceivePage />
      ) : (
        <LandingPage onNavigate={navigate} />
      )}
    </Layout>
  );
}

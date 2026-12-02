export type Route = 'home' | 'send' | 'receive';

export const ROUTE_PATHS: Record<Route, string> = {
  home: '/',
  send: '/send',
  receive: '/receive',
};

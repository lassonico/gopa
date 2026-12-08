import NotFound from '../components/NotFound';

export function loader() {
  throw new Response('No encontrado', { status: 404 });
}

export function ErrorBoundary() {
  return <NotFound />;
}

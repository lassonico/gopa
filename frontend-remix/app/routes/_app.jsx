import Layout from '../components/Layout';
import RequireAuth from '../components/RequireAuth';

export default function AppLayout() {
  return (
    <RequireAuth>
      <Layout />
    </RequireAuth>
  );
}

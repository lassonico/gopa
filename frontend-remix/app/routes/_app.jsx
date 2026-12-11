import { Outlet } from '@remix-run/react';
import RequireAuth from '../components/RequireAuth';

export default function AppLayout() {
  return (
    <RequireAuth>
      <Outlet />
    </RequireAuth>
  );
}

import { Outlet } from '@remix-run/react';
import RequireAuth from '../components/RequireAuth';
import InstallBanner from '../components/InstallBanner';

export default function AppLayout() {
  return (
    <RequireAuth>
      <Outlet />
      <InstallBanner />
    </RequireAuth>
  );
}

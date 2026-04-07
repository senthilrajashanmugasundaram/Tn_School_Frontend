import { Routes, Route } from 'react-router-dom';
import { HomePage } from '../pages/HomePage';
import { PortalPage } from '../pages/PortalPage';
import type { RoleKey } from '../lib/types';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      {(['admin', 'teacher', 'parent'] as RoleKey[]).map((role) => (
        <Route key={role} path={`/${role}`} element={<PortalPage role={role} />} />
      ))}
    </Routes>
  );
}

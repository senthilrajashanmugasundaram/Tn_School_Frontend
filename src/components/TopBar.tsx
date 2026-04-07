import { Link } from 'react-router-dom';

export function TopBar() {
  return (
    <header className="topbar">
      <Link to="/" className="brand">
        <span className="brand-mark">TN</span>
        <div>
          <strong>Tamil Nadu School Management System</strong>
          <p>Admin, Teacher and Parent operations in one secure workspace</p>
        </div>
      </Link>
      <div className="topbar-actions">
        <nav className="topnav">
          <Link to="/admin">Admin</Link>
          <Link to="/teacher">Teacher</Link>
          <Link to="/parent">Parent</Link>
        </nav>
        <div className="topbar-note">
          <span className="topbar-note-badge">Live API</span>
          <p>Spring Boot backend with role-based access</p>
        </div>
      </div>
    </header>
  );
}

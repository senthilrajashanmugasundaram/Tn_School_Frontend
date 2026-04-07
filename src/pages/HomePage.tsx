import { Link } from 'react-router-dom';
import { TopBar } from '../components/TopBar';

export function HomePage() {
  return (
    <div className="page-shell">
      <TopBar />
      <main className="hero-layout">
        <section className="hero-panel landing-hero">
          <p className="eyebrow">Built for Tamil Nadu school workflows</p>
          <h1>One school platform for daily operations, teaching work and parent communication.</h1>
          <p className="hero-copy">
            Designed around your modules: timetable, attendance, marks, homework SMS, fees, CMS, staff,
            transport, activities and reporting.
          </p>
          <p className="hero-copy">
            Each portal now connects to the Spring Boot backend and is organized into focused workspaces
            instead of one long scrolling dashboard.
          </p>
          <div className="cta-row">
            <Link className="primary-btn" to="/admin">Open Admin Workspace</Link>
            <Link className="secondary-btn" to="/teacher">View Teacher Workspace</Link>
            <Link className="secondary-btn" to="/parent">View Parent Workspace</Link>
          </div>

          <div className="landing-stat-band">
            <div>
              <strong>9</strong>
              <span>Core modules</span>
            </div>
            <div>
              <strong>3</strong>
              <span>Role portals</span>
            </div>
            <div>
              <strong>1</strong>
              <span>Spring backend</span>
            </div>
          </div>
        </section>

        <section className="hero-grid landing-grid">
          <article className="feature-card accent-sun role-feature-card">
            <span className="feature-kicker">Admin</span>
            <h2>Run the school</h2>
            <p>Academic setup, CMS, staff, transport, fees, exams and activity operations in one place.</p>
            <Link className="text-link" to="/admin">Go to admin portal</Link>
          </article>
          <article className="feature-card accent-sea role-feature-card">
            <span className="feature-kicker">Teacher</span>
            <h2>Handle classroom work</h2>
            <p>Mark attendance, publish homework, enter marks and stay aligned to class schedules.</p>
            <Link className="text-link" to="/teacher">Go to teacher portal</Link>
          </article>
          <article className="feature-card accent-earth role-feature-card">
            <span className="feature-kicker">Parent</span>
            <h2>Track child progress</h2>
            <p>View attendance, fees, marks, activities and timetable without a student login.</p>
            <Link className="text-link" to="/parent">Go to parent portal</Link>
          </article>
          <article className="feature-card accent-night platform-card">
            <span className="feature-kicker">Platform</span>
            <h2>Ready for deployment</h2>
            <ul>
              <li>Spring Boot backend with role-based access</li>
              <li>React frontend with mobile-friendly workspaces</li>
              <li>Render and Vercel deployment setup already included</li>
            </ul>
          </article>
        </section>
      </main>
    </div>
  );
}

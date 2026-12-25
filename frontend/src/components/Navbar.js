import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

function Navbar() {
  const token = localStorage.getItem('token');
  const role = localStorage.getItem('role');
  const [userName, setUserName] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const name = localStorage.getItem('userName') || localStorage.getItem('userEmail') || '';
    setUserName(name);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  const logout = () => {
    localStorage.clear();
    setMenuOpen(false);
    navigate('/login');
  };


  return (
    <header className="dg-navbar">
      <div className="dg-nav-inner">
        <Link to="/" className="dg-brand" aria-label="DocGuard home">
          <span className="dg-brand-mark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 20 5v6c0 5.2-3.5 8.8-8 11-4.5-2.2-8-5.8-8-11V5l8-3Z" /><path d="m8.5 12 2.2 2.2 4.8-5" /></svg></span>
          <span>Doc<span>Guard</span></span>
        </Link>

        <button
          type="button"
          className="dg-menu-toggle"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? '×' : '☰'}
        </button>

        <nav className={`dg-nav-links${menuOpen ? ' is-open' : ''}`} aria-label="Main navigation">
          <Link to="/" className={`dg-nav-link${location.pathname === "/" ? " active" : ""}`}>Home</Link>
          {!token && <>
            <Link to="/contact" className="dg-nav-link">Contact</Link>
            <Link to="/feedback" className="dg-nav-link">Feedback</Link>
            <Link to="/login" className="dg-nav-login">Sign in</Link>
            <Link to="/signup" className="dg-nav-register">Get started</Link>
          </>}
          {token && role === 'user' && <>
            <Link to="/dashboard" className="dg-nav-link">Dashboard</Link>
            <Link to="/downloads" className="dg-nav-link">My Downloads</Link>
            <Link to="/manage-access" className="dg-nav-link">Manage Access</Link>
            <Link to="/request-access" className="dg-nav-link">Request Access</Link>
            <Link to="/pending-requests" className="dg-nav-link">Pending Requests</Link>
            <Link to="/contact" className="dg-nav-link">Contact</Link>
            <Link to="/feedback" className="dg-nav-link">Feedback</Link>
          </>}
          {token && role === 'admin' && <>
            <Link to="/admin" className="dg-nav-link">Admin dashboard</Link>
            <Link to="/contact" className="dg-nav-link">Contact</Link>
            <Link to="/feedback" className="dg-nav-link">Feedback</Link>
          </>}
          {token && <>
            <Link to="/profile" className="dg-nav-profile" title={userName || 'Profile'} aria-label="Profile">
              <span>{(userName || 'U').trim().charAt(0).toUpperCase()}</span>
            </Link>
            <button type="button" onClick={logout} className="dg-nav-logout">Log out</button>
          </>}
        </nav>
      </div>
    </header>
  );
}

export default Navbar;

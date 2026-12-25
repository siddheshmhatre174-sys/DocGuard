import React from 'react';
import { Link } from 'react-router-dom';

function Footer() {
  return (
    <footer className="dg-footer">
      <div className="dg-container">
        <div className="dg-footer-main">
          <div className="dg-footer-brand">
            <Link to="/" className="dg-brand dg-brand-footer">
              <span className="dg-brand-mark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 20 5v6c0 5.2-3.5 8.8-8 11-4.5-2.2-8-5.8-8-11V5l8-3Z" /><path d="m8.5 12 2.2 2.2 4.8-5" /></svg></span>
              <span>Doc<span>Guard</span></span>
            </Link>
            <p>Document management with access control, location-aware rules, and security visibility.</p>
          </div>
          <div className="dg-footer-links">
            <div><b>Explore</b><Link to="/">Home</Link><Link to="/#features">Features</Link></div>
            <div><b>Support</b><Link to="/contact">Contact us</Link><Link to="/feedback">Feedback</Link></div>
            <div><b>Account</b><Link to="/login">Sign in</Link><Link to="/signup">Create account</Link></div>
          </div>
        </div>
        <div className="dg-footer-bottom">
          <span>© {new Date().getFullYear()} DocGuard. All rights reserved.</span>
          <span>Manage documents. Control access. Stay informed.</span>
        </div>
      </div>
    </footer>
  );
}

export default Footer;

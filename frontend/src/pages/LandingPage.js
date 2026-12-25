import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

const iconPaths = {
  shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>,
  pin: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
  signature: <><path d="m3 17 6-6 4 4 8-8" /><path d="M14 7h7v7" /><path d="M3 21h18" /></>,
  fileCheck: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><path d="M14 2v6h6" /><path d="m8 15 2.5 2.5L16 12" /></>,
  droplet: <><path d="M12 2.7S5 10 5 14a7 7 0 0 0 14 0c0-4-7-11.3-7-11.3Z" /><path d="M9 15a3 3 0 0 0 3 3" /></>,
  activity: <><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></>,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
  upload: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m17 8-5-5-5 5" /><path d="M12 3v12" /></>,
  lock: <><rect x="3" y="10" width="18" height="11" rx="2" /><path d="M7 10V7a5 5 0 0 1 10 0v3" /><path d="M12 14v3" /></>,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></>,
  arrow: <><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></>,
  check: <path d="m5 12 4 4L19 6" />,
  menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
  close: <><path d="m18 6-12 12M6 6l12 12" /></>,
};

function Icon({ name, size = 22, className = '' }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"
      strokeLinejoin="round" aria-hidden="true">
      {iconPaths[name]}
    </svg>
  );
}

const features = [
  {
    icon: 'lock',
    number: '01',
    title: 'Controlled document access',
    description: 'Manage who can access your documents with role-based permissions and configurable access rules.',
    tone: 'blue',
  },
  {
    icon: 'pin',
    number: '02',
    title: 'Geolocation-based restrictions',
    description: 'Apply location-aware access rules to help restrict document access to permitted geographical areas.',
    tone: 'violet',
  },
  {
    icon: 'signature',
    number: '03',
    title: 'Digital signatures',
    description: 'Support document signing workflows and keep verification information associated with signed documents.',
    tone: 'cyan',
  },
  {
    icon: 'droplet',
    number: '04',
    title: 'Document watermarking',
    description: 'Add watermarks to help identify document copies and discourage unauthorized redistribution.',
    tone: 'indigo',
  },
  {
    icon: 'fileCheck',
    number: '05',
    title: 'Document verification',
    description: 'Use document verification features to review authenticity-related information and verification records.',
    tone: 'green',
  },
  {
    icon: 'activity',
    number: '06',
    title: 'Activity and security monitoring',
    description: 'Review audit activity, access events, and security alerts through the application dashboard.',
    tone: 'orange',
  },
];

const workflow = [
  ['upload', 'Upload documents', 'Add documents to your workspace and manage their associated information.'],
  ['users', 'Set access permissions', 'Configure access rules and decide who should be able to use each document.'],
  ['shield', 'Apply security controls', 'Use location-aware restrictions, watermarking, signatures, and verification features.'],
  ['eye', 'Review activity', 'Use access requests, logs, and security monitoring to maintain visibility.'],
];

function LandingPage() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    setIsLoggedIn(!!localStorage.getItem('token'));
  }, []);

  const primaryLink = isLoggedIn ? '/dashboard' : '/signup';
  const primaryLabel = isLoggedIn ? 'Open Dashboard' : 'Get started';
  const secondaryLink = isLoggedIn ? '/profile' : '/login';
  const secondaryLabel = isLoggedIn ? 'View profile' : 'Sign in';

  return (
    <main className="dg-home">
      <section className="dg-hero">
        <div className="dg-hero-grid" aria-hidden="true" />
        <div className="dg-container dg-hero-layout">
          <div className="dg-hero-copy">
            <div className="dg-eyebrow dg-eyebrow-light">
              <span className="dg-eyebrow-dot" />
              DOCUMENT SECURITY &amp; ACCESS MANAGEMENT
            </div>
            <h1>Keep your documents <span>secure.</span> Stay in control.</h1>
            <p className="dg-hero-lead">
              DocGuard brings document management and security controls together.
              Manage access, apply location-aware restrictions, and keep track of
              important document activity from one place.
            </p>
            <div className="dg-hero-actions">
              <Link to={primaryLink} className="dg-button dg-button-primary">
                {primaryLabel}<Icon name="arrow" size={18} />
              </Link>
              <a href="#features" className="dg-button dg-button-ghost">Explore features</a>
            </div>
            <div className="dg-hero-note">
              <span className="dg-note-check"><Icon name="check" size={14} /></span>
              Access control · Location-aware rules · Document verification
            </div>
          </div>

          <div className="dg-visual-wrap" aria-label="Illustration of a secure document management dashboard">
            <div className="dg-orbit dg-orbit-one" />
            <div className="dg-orbit dg-orbit-two" />
            <div className="dg-dashboard-visual">
              <div className="dg-visual-topbar">
                <div className="dg-window-dots"><i /><i /><i /></div>
                <span>DOCGUARD WORKSPACE</span>
                <span className="dg-live-indicator"><b /> SECURE SPACE</span>
              </div>
              <div className="dg-visual-body">
                <div className="dg-visual-sidebar">
                  <div className="dg-mini-brand"><Icon name="shield" size={17} /></div>
                  <span className="active" /><span /><span /><span />
                </div>
                <div className="dg-visual-content">
                  <div className="dg-visual-heading">
                    <div><small>WORKSPACE OVERVIEW</small><strong>Your documents</strong></div>
                    <div className="dg-avatar">DG</div>
                  </div>
                  <div className="dg-visual-summary">
                    <div><span className="dg-summary-icon"><Icon name="fileCheck" size={17} /></span><small>DOCUMENTS</small><b>Managed files</b></div>
                    <div><span className="dg-summary-icon violet"><Icon name="shield" size={17} /></span><small>PROTECTION</small><b>Access rules</b></div>
                  </div>
                  <div className="dg-visual-panel">
                    <div className="dg-panel-heading"><b>Recent activity</b><span>Overview</span></div>
                    <div className="dg-activity-row"><span className="dg-file-icon">PDF</span><div><b>Project document</b><small>Access permissions</small></div><em className="dg-status status-green">Controlled</em></div>
                    <div className="dg-activity-row"><span className="dg-file-icon file-blue">DOC</span><div><b>Shared document</b><small>Verification record</small></div><em className="dg-status status-blue">Verified</em></div>
                    <div className="dg-activity-row"><span className="dg-file-icon file-purple">PDF</span><div><b>Restricted file</b><small>Location rule</small></div><em className="dg-status status-purple">Restricted</em></div>
                  </div>
                </div>
              </div>
            </div>
            <div className="dg-floating-card dg-floating-location">
              <span className="dg-float-icon"><Icon name="pin" size={18} /></span>
              <span><b>Location-aware access</b><small>Rules-based permissions</small></span>
            </div>
            <div className="dg-floating-card dg-floating-shield">
              <span className="dg-float-icon"><Icon name="shield" size={18} /></span>
              <span><b>Security controls</b><small>Access with oversight</small></span>
            </div>
          </div>
        </div>
        <div className="dg-hero-bottom">
          <div className="dg-container dg-hero-bottom-inner">
            <span>ONE WORKSPACE FOR DOCUMENT SECURITY</span>
            <div><span>ACCESS CONTROL</span><i /> <span>GEOLOCATION RULES</span><i /> <span>VERIFICATION</span><i /> <span>ACTIVITY MONITORING</span></div>
          </div>
        </div>
      </section>

      <section className="dg-intro dg-section">
        <div className="dg-container dg-intro-grid">
          <div>
            <div className="dg-eyebrow">INTRODUCING DOCGUARD</div>
            <h2>More than document storage. <span>A smarter way to manage access.</span></h2>
          </div>
          <div className="dg-intro-copy">
            <p>
              Managing digital documents means managing who can see them, what they
              can do with them, and how their activity is reviewed. DocGuard brings
              these tasks into a single application.
            </p>
            <p>
              From permission-based sharing to location-related restrictions and
              document protection features, DocGuard helps make document workflows
              more controlled and easier to oversee.
            </p>
            <Link to={isLoggedIn ? '/dashboard' : '/signup'} className="dg-text-link">
              {isLoggedIn ? 'Go to your workspace' : 'Explore your workspace'} <Icon name="arrow" size={17} />
            </Link>
          </div>
        </div>
      </section>

      <section className="dg-features dg-section" id="features">
        <div className="dg-container">
          <div className="dg-section-heading">
            <div className="dg-eyebrow">BUILT FOR DOCUMENT CONTROL</div>
            <h2>Tools that help protect <span>every document.</span></h2>
            <p>Explore the capabilities that bring access management, document protection, and activity visibility together.</p>
          </div>
          <div className="dg-feature-grid">
            {features.map((feature) => (
              <article className="dg-feature-card" key={feature.number}>
                <div className={`dg-feature-icon tone-${feature.tone}`}><Icon name={feature.icon} size={23} /></div>
                <div className="dg-feature-number">{feature.number}</div>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
                <span className="dg-feature-line" />
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="dg-workflow dg-section">
        <div className="dg-container">
          <div className="dg-section-heading">
            <div className="dg-eyebrow">A CLEARER WORKFLOW</div>
            <h2>From upload to oversight, <span>all in one flow.</span></h2>
            <p>DocGuard brings key document-management activities into a connected workflow.</p>
          </div>
          <div className="dg-workflow-grid">
            {workflow.map(([icon, title, description], index) => (
              <article className="dg-workflow-step" key={title}>
                <div className="dg-step-top"><span className="dg-step-icon"><Icon name={icon} size={22} /></span><span className="dg-step-count">0{index + 1}</span></div>
                <h3>{title}</h3>
                <p>{description}</p>
                {index < workflow.length - 1 && <span className="dg-step-connector" aria-hidden="true" />}
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="dg-location-section dg-section">
        <div className="dg-container dg-location-layout">
          <div className="dg-location-art">
            <div className="dg-map-card">
              <div className="dg-map-grid" />
              <div className="dg-map-ring ring-a" /><div className="dg-map-ring ring-b" />
              <div className="dg-map-pin"><Icon name="pin" size={25} /></div>
              <div className="dg-map-label label-one"><span /> PERMITTED AREA</div>
              <div className="dg-map-label label-two"><span /> ACCESS RULE</div>
              <div className="dg-map-caption"><Icon name="shield" size={16} /> LOCATION-AWARE CONTROL</div>
            </div>
          </div>
          <div className="dg-location-copy">
            <div className="dg-eyebrow">LOCATION-AWARE DOCUMENT ACCESS</div>
            <h2>Access can depend on <span>where you are.</span></h2>
            <p>
              DocGuard includes location-related access controls that help apply
              geographical conditions to document permissions. This adds another
              layer of context when managing access to sensitive files.
            </p>
            <ul className="dg-check-list">
              <li><span><Icon name="check" size={14} /></span> Location-related access rules</li>
              <li><span><Icon name="check" size={14} /></span> Permission-aware document workflows</li>
              <li><span><Icon name="check" size={14} /></span> Better visibility into access activity</li>
            </ul>
            <Link to={isLoggedIn ? '/manage-access' : '/signup'} className="dg-button dg-button-dark">
              {isLoggedIn ? 'Manage access' : 'Get started'} <Icon name="arrow" size={18} />
            </Link>
          </div>
        </div>
      </section>

      <section className="dg-benefits dg-section">
        <div className="dg-container">
          <div className="dg-section-heading">
            <div className="dg-eyebrow">WHY DOCGUARD</div>
            <h2>Bring confidence to your <span>document workflows.</span></h2>
          </div>
          <div className="dg-benefit-grid">
            <div className="dg-benefit"><Icon name="shield" size={24} /><h3>Protection-focused</h3><p>Bring multiple document protection and access-control capabilities together.</p></div>
            <div className="dg-benefit"><Icon name="users" size={24} /><h3>Permission-led sharing</h3><p>Manage document access through roles, rules, and access request workflows.</p></div>
            <div className="dg-benefit"><Icon name="activity" size={24} /><h3>Greater visibility</h3><p>Review activity and security-related information through monitoring tools.</p></div>
          </div>
        </div>
      </section>

      <section className="dg-cta-section">
        <div className="dg-container">
          <div className="dg-cta-card">
            <div className="dg-cta-glow" />
            <div className="dg-cta-content">
              <div className="dg-eyebrow dg-eyebrow-light">TAKE THE NEXT STEP</div>
              <h2>Bring your document workflows under control.</h2>
              <p>Manage documents, configure access, and review activity with DocGuard.</p>
              <div className="dg-hero-actions">
                <Link to={primaryLink} className="dg-button dg-button-white">{primaryLabel}<Icon name="arrow" size={18} /></Link>
                {!isLoggedIn && <Link to={secondaryLink} className="dg-button dg-button-ghost">Already have an account?</Link>}
              </div>
            </div>
            <div className="dg-cta-emblem"><Icon name="shield" size={86} /></div>
          </div>
        </div>
      </section>
    </main>
  );
}

export default LandingPage;

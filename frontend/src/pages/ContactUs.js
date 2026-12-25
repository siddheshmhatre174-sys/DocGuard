import React from 'react';
import { Link } from 'react-router-dom';

const ContactUs = () => {
  return (
    <main className="dg-contact-page">
      <section className="dg-contact-hero">
        <div className="dg-contact-hero-inner">
          <span className="dg-contact-kicker">WE'RE HERE TO HELP</span>
          <h1>Let's talk about <span>document security.</span></h1>
          <p>Have a question about DocGuard or need assistance? Reach out using the contact details below.</p>
          <div className="dg-contact-hero-note"><span>✦</span> Support for your DocGuard journey</div>
        </div>
        <div className="dg-contact-orbit dg-contact-orbit-a" />
        <div className="dg-contact-orbit dg-contact-orbit-b" />
      </section>

      <section className="dg-contact-content">
        <div className="dg-contact-intro">
          <span className="dg-auth-eyebrow">GET IN TOUCH</span>
          <h2>How can we help?</h2>
          <p>Choose the contact method that works best for you. For general questions, support, or feedback, we'd be glad to hear from you.</p>
        </div>
        <div className="dg-contact-cards">
          <article className="dg-contact-card">
            <div className="dg-contact-icon">✉</div>
            <span className="dg-contact-card-label">EMAIL SUPPORT</span>
            <h3>Send us an email</h3>
            <p>Write to us with your question or support request.</p>
            <a href="mailto:support@docguard.com">support@docguard.com <span>↗</span></a>
          </article>
          <article className="dg-contact-card">
            <div className="dg-contact-icon dg-contact-icon-green">☎</div>
            <span className="dg-contact-card-label">PHONE</span>
            <h3>Call our team</h3>
            <p>Use the phone contact listed for DocGuard enquiries.</p>
            <a href="tel:+918822993355">+91 8822993355 <span>↗</span></a>
          </article>
          <article className="dg-contact-card dg-contact-card-dark">
            <div className="dg-contact-icon dg-contact-icon-light">↗</div>
            <span className="dg-contact-card-label">EXPLORE DOCGUARD</span>
            <h3>Back to your workspace</h3>
            <p>Learn more about document management and access controls.</p>
            <Link to="/">Explore DocGuard <span>→</span></Link>
          </article>
        </div>
        <div className="dg-contact-bottom">
          <div><span className="dg-contact-bottom-icon">i</span><p><b>Before you reach out</b><small>Please don't include passwords, verification codes, or other sensitive account information in your message.</small></p></div>
          <Link to="/feedback">Share product feedback <span>→</span></Link>
        </div>
      </section>
    </main>
  );
};

export default ContactUs;

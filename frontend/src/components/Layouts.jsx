/** The building blocks every page is made of. */
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export function PageHead({ title, text, back, children }) {
  return (
    <header className="page-head">
      <div>
        {back && <Link className="back" to={back}><ArrowLeft size={16} aria-hidden="true" />Back</Link>}
        <h1>{title}</h1>
        {text && <p className="muted">{text}</p>}
      </div>
      {children && <div className="actions">{children}</div>}
    </header>
  );
}

export function Card({ title, icon: Icon, action, className = '', children }) {
  return (
    <section className={`card ${className}`}>
      {title && (
        <div className="card-head">
          <h2>{Icon && <Icon size={20} aria-hidden="true" />}{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** One line in a list. With `to`, the whole line is a link. */
export function Row({ to, title, detail, children }) {
  const Tag = to ? Link : 'div';
  return (
    <Tag className="row" {...(to && { to })}>
      <div className="row-text"><strong>{title}</strong>{detail && <small>{detail}</small>}</div>
      {children && <div className="row-end">{children}</div>}
      {to && <ChevronRight className="chevron" size={18} aria-hidden="true" />}
    </Tag>
  );
}

export function CodeBox({ label, code }) {
  return <div className="code-box"><small>{label}</small><strong>{code}</strong></div>;
}

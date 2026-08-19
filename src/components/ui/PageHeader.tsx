import type { ReactNode } from "react";

type PageHeaderProps = {
  title: string;
  description?: string;
  eyebrow?: string;
  action?: ReactNode;
  className?: string;
};

export function PageHeader({ title, description, eyebrow, action, className = "" }: PageHeaderProps) {
  return (
    <header className={`page-header ${className}`.trim()}>
      {eyebrow && <span className="page-eyebrow">{eyebrow}</span>}
      <div className="page-header-row">
        <div>
          <h1>{title}</h1>
          {description && <p className="page-header-description">{description}</p>}
        </div>
        {action && <div className="page-header-action">{action}</div>}
      </div>
    </header>
  );
}

export default PageHeader;

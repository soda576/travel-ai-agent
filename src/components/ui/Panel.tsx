import type { ElementType, HTMLAttributes, ReactNode } from "react";

type PanelProps = HTMLAttributes<HTMLElement> & {
  as?: ElementType;
  children: ReactNode;
  /** Floating layer (modal/drawer/composer): adds the single low-alpha shadow. */
  overlay?: boolean;
};

export function Panel({ as: Component = "section", overlay = false, className = "", children, ...props }: PanelProps) {
  return (
    <Component className={`ui-panel ${overlay ? "ui-panel-overlay" : ""} ${className}`.trim()} {...props}>
      {children}
    </Component>
  );
}

export default Panel;

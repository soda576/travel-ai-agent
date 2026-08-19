import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type SafeMarkdownProps = {
  content: string;
  className?: string;
};

export default function SafeMarkdown({ content, className = "" }: SafeMarkdownProps) {
  return (
    <div className={`prose prose-sm max-w-none text-[var(--qn-ink)] ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a({ href, children, ...props }) {
            const isExternal = href?.startsWith("http://") || href?.startsWith("https://");
            return (
              <a
                href={href}
                target={isExternal ? "_blank" : undefined}
                rel={isExternal ? "noreferrer noopener" : undefined}
                className="text-[var(--qn-info)] hover:underline font-medium"
                {...props}
              >
                {children}
              </a>
            );
          },
          h1: ({ children }) => <h1 className="text-lg font-bold my-2 text-[var(--qn-ink)]">{children}</h1>,
          h2: ({ children }) => <h2 className="text-base font-bold my-2 text-[var(--qn-ink)]">{children}</h2>,
          h3: ({ children }) => <h3 className="text-sm font-bold my-1.5 text-[var(--qn-ink)]">{children}</h3>,
          h4: ({ children }) => <h4 className="text-xs font-bold my-1 text-[var(--qn-ink)]">{children}</h4>,
          p: ({ children }) => <p className="my-1.5 leading-relaxed text-[var(--qn-ink)]">{children}</p>,
          ul: ({ children }) => <ul className="list-disc list-inside my-2 space-y-1 text-[var(--qn-ink)]">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal list-inside my-2 space-y-1 text-[var(--qn-ink)]">{children}</ol>,
          li: ({ children }) => <li className="my-0.5">{children}</li>,
          hr: () => <hr className="my-3 border-[var(--qn-line)]" />,
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-[var(--qn-line-strong)] pl-3 py-1 my-2 bg-[var(--qn-surface-muted)] text-[var(--qn-body)] rounded-r-md">
              {children}
            </blockquote>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

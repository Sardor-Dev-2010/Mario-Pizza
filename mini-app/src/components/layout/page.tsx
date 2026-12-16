/**Consistent page shell and section rhythm shared by every panel.*/

import { useId, type HTMLAttributes, type ReactNode } from "react";

import { cn } from "@/utils/cn";

export function Page({ children, className, ...props }: HTMLAttributes<HTMLElement>) {
  return (
    <section className={cn("space-y-6 md:space-y-8", className)} {...props}>
      {children}
    </section>
  );
}

export function PageSection({
  title,
  description,
  actions,
  children,
  className,
}: {
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const headingId = useId();
  return (
    <section className={cn("space-y-4", className)} aria-labelledby={title ? headingId : undefined}>
      {(title || actions) && (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            {title && (
              <h2 id={headingId} className="text-sub text-ink">
                {title}
              </h2>
            )}
            {description && (
              <p className="mt-1 max-w-[70ch] text-base text-ink-600">{description}</p>
            )}
          </div>
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

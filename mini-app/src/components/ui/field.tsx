/**Form field wrapper: label, hint and error wired to the control with ARIA.*/

import { AlertCircle } from "lucide-react";
import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";

import { Label } from "@/components/ui/input";
import { cn } from "@/utils/cn";

type DescribedChild = ReactElement<{
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean | "true" | "false";
  "aria-required"?: boolean | "true" | "false";
}>;

export function Field({
  label,
  htmlFor,
  hint,
  error,
  required = false,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const hintId = hint ? `${htmlFor}-hint` : undefined;
  const errorId = error ? `${htmlFor}-error` : undefined;
  const child = Children.only(children);
  const explicitDescribedBy = isValidElement<DescribedChild["props"]>(child)
    ? child.props["aria-describedby"]
    : undefined;
  // The hint is not rendered while an error is shown, so never reference it then.
  const describedBy = error ? errorId : (hintId ?? explicitDescribedBy);
  const control = isValidElement<DescribedChild["props"]>(child)
    ? cloneElement(child as DescribedChild, {
        id: htmlFor,
        "aria-describedby": describedBy,
        "aria-invalid": error ? true : undefined,
        "aria-required": required || undefined,
      })
    : child;

  return (
    <div className={cn("space-y-1", className)}>
      <div className="flex items-center gap-1">
        <Label htmlFor={htmlFor}>{label}</Label>
        {required && (
          <span aria-hidden="true" className="mb-1 text-label text-absent">
            *
          </span>
        )}
      </div>
      {control}
      {hint && !error && (
        <p id={hintId} className="text-caption text-ink-600">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="flex items-center gap-1.5 text-label text-absent">
          <AlertCircle size={14} aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
}

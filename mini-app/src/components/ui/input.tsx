/**Form primitives: 44px inputs, 12px radius, visible focus and error states.*/

import { AlertCircle } from "lucide-react";
import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

import { cn } from "@/utils/cn";

const base =
  "min-h-11 w-full rounded-input border border-input bg-white px-3 text-base text-ink placeholder:text-ink-500 focus:border-indigo focus:outline-none focus:ring-4 focus:ring-cornflower disabled:bg-fog disabled:text-ink-500 aria-[invalid=true]:border-absent aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-absent-bg";

export function Label({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1 block text-label text-ink-600">
      {children}
    </label>
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(base, className)} {...props} />;
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(base, "select-chevron", className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(base, "min-h-24 py-2", className)} {...props} />;
}

export function Checkbox({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input type="checkbox" className={cn("h-6 w-6 shrink-0 accent-indigo", className)} {...props} />
  );
}

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1 flex items-center gap-1.5 text-label text-absent" role="alert">
      <AlertCircle size={14} />
      {message}
    </p>
  );
}

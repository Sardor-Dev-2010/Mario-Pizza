/**Renders the plain-Markdown consent document without pulling in a Markdown library.*/

import type { ReactNode } from "react";

function inline(text: string): ReactNode[] {
  return text
    .split(/(\*\*[^*]+\*\*)/g)
    .filter(Boolean)
    .map((part, index) =>
      part.startsWith("**") && part.endsWith("**") ? (
        <strong key={index} className="font-semibold text-ink">
          {part.slice(2, -2)}
        </strong>
      ) : (
        <span key={index}>{part}</span>
      ),
    );
}

export function LegalText({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);
  return (
    <div className="space-y-1.5">
      {lines.map((line, index) => {
        const value = line.trim();
        if (!value) return null;
        if (value.startsWith("### ")) {
          return (
            <h5 key={index} className="pt-2 text-label font-semibold text-ink">
              {value.slice(4)}
            </h5>
          );
        }
        if (value.startsWith("## ")) {
          return (
            <h4 key={index} className="pt-2 text-label font-semibold text-ink">
              {value.slice(3)}
            </h4>
          );
        }
        if (value.startsWith("# ")) {
          return (
            <h3 key={index} className="text-sub text-ink">
              {value.slice(2)}
            </h3>
          );
        }
        if (/^[-*] /.test(value)) {
          return (
            <p key={index} className="pl-4 text-label text-ink-600">
              • {inline(value.slice(2))}
            </p>
          );
        }
        return (
          <p key={index} className="text-label text-ink-600">
            {inline(value)}
          </p>
        );
      })}
    </div>
  );
}

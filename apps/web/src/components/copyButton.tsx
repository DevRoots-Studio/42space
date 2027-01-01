import { useState } from "react";

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [result, setResult] = useState<"Copy" | "Copied" | "Select it">("Copy");
  return (
    <button
      type="button"
      className="copy"
      aria-label={result === "Copy" ? label : result}
      aria-live="polite"
      onClick={async () => {
        setResult((await copyText(text)) ? "Copied" : "Select it");
        setTimeout(() => setResult("Copy"), 1600);
      }}
    >
      {result}
    </button>
  );
}

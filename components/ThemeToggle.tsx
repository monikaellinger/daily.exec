"use client";

import { useEffect, useState } from "react";

type Theme = "light" | "dark";

export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("light");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const current = (document.documentElement.getAttribute("data-theme") as Theme) || "light";
    setTheme(current);
    setMounted(true);
  }, []);

  function toggle() {
    const next: Theme = theme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("theme", next);
    } catch {}
    setTheme(next);
  }

  // Render a stable label until mounted to avoid hydration mismatch.
  const label = !mounted ? "—" : theme === "dark" ? "[ light ]" : "[ dark ]";
  const aria = !mounted ? "Toggle theme" : `Switch to ${theme === "dark" ? "light" : "dark"} mode`;

  return (
    <button onClick={toggle} aria-label={aria} title={aria}>
      {label}
    </button>
  );
}

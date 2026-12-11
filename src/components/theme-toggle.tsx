"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";

/** Light/dark switch. Icons are toggled with CSS so server and client markup match. */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  return (
    <Button
      variant="secondary"
      size="sm"
      className="size-9 px-0"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={isDark ? "Увімкнути світлу тему" : "Увімкнути темну тему"}
    >
      <Moon className="size-4 dark:hidden" aria-hidden="true" />
      <Sun className="hidden size-4 dark:block" aria-hidden="true" />
    </Button>
  );
}

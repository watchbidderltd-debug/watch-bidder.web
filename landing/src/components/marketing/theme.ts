export const THEME_STORAGE_KEY = "luvore-theme";

export type MarketingTheme = "dark" | "light";

export function applyMarketingTheme(theme: MarketingTheme) {
  if (theme === "light") {
    document.documentElement.setAttribute("data-theme", "light");
  } else {
    document.documentElement.removeAttribute("data-theme");
  }
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // localStorage unavailable (private mode, blocked) — theme just won't persist
  }
}

// Inline, blocking script so the stored theme applies before first paint —
// otherwise a returning visitor sees a flash of the dark default.
export const themeInitScript = `try{if(localStorage.getItem('${THEME_STORAGE_KEY}')==='light')document.documentElement.setAttribute('data-theme','light');}catch(e){}`;

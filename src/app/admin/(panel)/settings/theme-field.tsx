import { useId } from "react";
import { themeLabels, themes, type Theme } from "@/store/themes";
import styles from "../../admin.module.css";

/** The choice of the storefront's Theme, with a small drawing of each. */
export function ThemeField({ theme, error }: { theme: string; error: string | undefined }) {
  const id = useId();
  return (
    <fieldset
      role="radiogroup"
      className={styles.themes}
      aria-invalid={!!error}
      aria-describedby={error ? `${id}-hint ${id}-error` : `${id}-hint`}
    >
      <legend>ערכת עיצוב</legend>
      <p id={`${id}-hint`} className={styles.hint}>
        העיצוב של כל עמודי החנות. אפשר להחליף בכל רגע, והמוצרים והתמונות נשארים כמו שהם.
      </p>
      {themes.map((value) => (
        <label key={value} className={styles.theme}>
          <ThemeDrawing theme={value} />
          <span className={styles.themeName}>
            <input
              type="radio"
              name="theme"
              value={value}
              defaultChecked={value === theme}
              aria-describedby={`${id}-${value}`}
            />
            {themeLabels[value].name}
          </span>
          <span id={`${id}-${value}`} className={styles.hint}>
            {themeLabels[value].description}
          </span>
        </label>
      ))}
      {error && (
        <p id={`${id}-error`} className={styles.fieldError}>
          {error}
        </p>
      )}
    </fieldset>
  );
}

/** The homepage in a few shapes, drawn right to left like the storefront. */
function ThemeDrawing({ theme }: { theme: Theme }) {
  return (
    <svg viewBox="0 0 160 110" aria-hidden="true">
      <rect width="160" height="110" fill="#fff" />
      {drawings[theme]}
    </svg>
  );
}

const columns = [8, 45, 82, 119];

const drawings = {
  quiet: (
    <>
      <path d="M130 7h22" stroke="#2b1a2e" strokeWidth="3" />
      <path d="M60 7h50" stroke="#2b1a2e" />
      <rect y="14" width="160" height="50" fill="#dfe4ee" />
      <circle cx="115" cy="39" r="16" fill="#8592b3" />
      <path d="M28 40h42" stroke="#2b1a2e" strokeWidth="4" />
      <rect x="52" y="50" width="18" height="7" fill="#2b1a2e" />
      {columns.map((x) => (
        <rect key={x} x={x} y="72" width="33" height="26" fill="#eae5ea" />
      ))}
      <rect y="105" width="160" height="5" fill="#2b1a2e" />
    </>
  ),
  colorful: (
    <>
      <rect width="160" height="14" fill="#2b2be0" />
      <path d="M130 7h22" stroke="#fff" strokeWidth="4" />
      <rect x="8" y="3" width="16" height="8" rx="4" fill="#ffe066" />
      <rect y="14" width="160" height="42" fill="#ffb3cf" />
      <path d="M96 26h56M112 37h40" stroke="#1b1464" strokeWidth="8" />
      <rect x="130" y="45" width="22" height="7" rx="3.5" fill="#1b1464" />
      <circle cx="42" cy="35" r="15" fill="#2b2be0" />
      {["#c9ecff", "#2b2be0", "#ffe066", "#e5123f"].map((color, i) => (
        <rect key={color} x={columns[i]} y="61" width="33" height="16" rx="5" fill={color} />
      ))}
      {["#c9ecff", "#ffd0dc", "#d9d0ff", "#ffe066"].map((color, i) => (
        <rect key={color} x={columns[i]} y="82" width="33" height="19" rx="5" fill={color} />
      ))}
      <rect y="105" width="160" height="5" fill="#2b2be0" />
    </>
  ),
  catalog: (
    <>
      <rect width="160" height="12" fill="#0c4a4e" />
      <path d="M132 6h20" stroke="#fff" strokeWidth="3" />
      <rect x="126" y="18" width="28" height="8" fill="#0c4a4e" />
      <path d="M136 32h16M140 40h12M134 48h18" stroke="#6b7674" strokeWidth="2" />
      <rect x="6" y="18" width="55" height="22" fill="#fbe3a4" />
      <rect x="65" y="18" width="55" height="22" fill="#fbe3a4" />
      <path d="M22 29h18M81 29h18" stroke="#b3261e" strokeWidth="4" />
      {[46, 73].map((y) =>
        [6, 34.5, 63, 91.5].map((x) => (
          <g key={`${x} ${y}`}>
            <rect x={x} y={y} width="28.5" height="27" fill="none" stroke="#b8c2bf" />
            <circle cx={x + 14} cy={y + 10} r="6" fill="#9db5b1" />
            <path d={`M${x + 12} ${y + 21}h12`} stroke="#17211f" strokeWidth="2" />
          </g>
        )),
      )}
      <rect y="105" width="160" height="5" fill="#0c4a4e" />
    </>
  ),
} satisfies Record<Theme, React.ReactNode>;

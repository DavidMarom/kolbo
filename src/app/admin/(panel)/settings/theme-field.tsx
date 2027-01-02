import { useId, useState } from "react";
import { colorField, type SettingsFormValues } from "@/store/settings-input";
import {
  colorRoles,
  colorVariables,
  defaultColors,
  themeLabels,
  themes,
  type ColorRole,
  type Theme,
} from "@/store/themes";
import styles from "../../admin.module.css";

const roleLabels: Record<ColorRole, string> = { primary: "צבע ראשי", secondary: "צבע משני" };

type Props = {
  values: SettingsFormValues;
  onPick: (theme: Theme) => void;
  error: string | undefined;
};

/** The choice of the storefront's Theme, with a small drawing and the two colors of each. */
export function ThemeField({ values, onPick, error }: Props) {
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
        העיצוב של כל עמודי החנות. אפשר להחליף בכל רגע, והמוצרים והתמונות נשארים כמו שהם. לכל ערכה
        יש צבעים משלה: הראשי צובע את הכפתורים ואת הפסים של החנות, והמשני את הרקע של
        התמונה הגדולה או של המבצעים. צבע הכיתוב שעליהם מתאים את עצמו, כדי שיהיה קריא.
      </p>
      {themes.map((theme) => (
        <ThemeOption key={theme} theme={theme} values={values} onPick={() => onPick(theme)} />
      ))}
      {error && (
        <p id={`${id}-error`} className={styles.fieldError}>
          {error}
        </p>
      )}
    </fieldset>
  );
}

function ThemeOption(props: { theme: Theme; values: SettingsFormValues; onPick: () => void }) {
  const { theme, values, onPick } = props;
  const id = useId();
  const [colors, setColors] = useState({
    primary: values[colorField(theme, "primary")],
    secondary: values[colorField(theme, "secondary")],
  });
  const { name, description } = themeLabels[theme];
  const defaults = defaultColors[theme];
  // Only what differs, because a Theme with its own two colors keeps its other colors too.
  const changed = Object.fromEntries(
    colorRoles.filter((role) => colors[role] !== defaults[role]).map((role) => [role, colors[role]]),
  );
  return (
    <div className={styles.theme}>
      <label>
        <ThemeDrawing theme={theme} variables={colorVariables(theme, { [theme]: changed })} />
        <span className={styles.themeName}>
          <input
            type="radio"
            name="theme"
            value={theme}
            defaultChecked={theme === values.theme}
            onChange={onPick}
            aria-describedby={`${id}-description`}
          />
          {name}
        </span>
        <span id={`${id}-description`} className={styles.hint}>
          {description}
        </span>
      </label>
      <div role="group" aria-label={`הצבעים של ערכת ${name}`} className={styles.themeColors}>
        {colorRoles.map((role) => (
          <label key={role}>
            <input
              type="color"
              name={colorField(theme, role)}
              value={colors[role]}
              onChange={(event) => setColors({ ...colors, [role]: event.target.value })}
            />
            {roleLabels[role]}
          </label>
        ))}
        {/* Not `disabled`, which would drop the keyboard focus right after a click. */}
        <button
          type="button"
          aria-disabled={Object.keys(changed).length === 0}
          onClick={() => setColors(defaults)}
        >
          שחזר לברירת מחדל
        </button>
      </div>
    </div>
  );
}

/** The homepage in a few shapes, drawn right to left like the storefront. */
function ThemeDrawing(props: { theme: Theme; variables: Record<string, string> }) {
  return (
    <svg viewBox="0 0 160 110" aria-hidden="true" style={props.variables}>
      <rect width="160" height="110" fill="#fff" />
      {drawings[props.theme]}
    </svg>
  );
}

const columns = [8, 45, 82, 119];

const tileColors = [
  "var(--own-primary-tint, #c9ecff)",
  "var(--primary)",
  "var(--own-accent, #ffe066)",
  "var(--own-secondary-tint, #e5123f)",
];
const frameColors = [
  "var(--own-primary-tint, #c9ecff)",
  "var(--own-secondary-tint, #ffd0dc)",
  "var(--own-primary-tint, #d9d0ff)",
  "var(--own-accent, #ffe066)",
];

const drawings = {
  quiet: (
    <>
      <path d="M130 7h22" stroke="#2b1a2e" strokeWidth="3" />
      <path d="M60 7h50" stroke="#2b1a2e" />
      <rect y="14" width="160" height="50" fill="var(--secondary)" />
      <circle cx="115" cy="39" r="16" fill="#8592b3" />
      <path d="M28 40h42" stroke="var(--own-on-secondary, #2b1a2e)" strokeWidth="4" />
      <rect x="52" y="50" width="18" height="7" fill="var(--primary)" />
      {columns.map((x) => (
        <rect key={x} x={x} y="72" width="33" height="26" fill="#eae5ea" />
      ))}
      <rect y="105" width="160" height="5" fill="var(--primary)" />
    </>
  ),
  colorful: (
    <>
      <rect width="160" height="14" fill="var(--primary)" />
      <path d="M130 7h22" stroke="var(--on-primary)" strokeWidth="4" />
      <rect x="8" y="3" width="16" height="8" rx="4" fill="var(--own-accent, #ffe066)" />
      <rect y="14" width="160" height="42" fill="var(--secondary)" />
      <path d="M96 26h56M112 37h40" stroke="var(--own-on-secondary, #1b1464)" strokeWidth="8" />
      <rect x="130" y="45" width="22" height="7" rx="3.5" fill="var(--own-primary, #1b1464)" />
      <circle cx="42" cy="35" r="15" fill="var(--primary)" />
      {tileColors.map((color, i) => (
        <rect key={columns[i]} x={columns[i]} y="61" width="33" height="16" rx="5" fill={color} />
      ))}
      {frameColors.map((color, i) => (
        <rect key={columns[i]} x={columns[i]} y="82" width="33" height="19" rx="5" fill={color} />
      ))}
      <rect y="105" width="160" height="5" fill="var(--primary)" />
    </>
  ),
  catalog: (
    <>
      <rect width="160" height="12" fill="var(--primary)" />
      <path d="M132 6h20" stroke="var(--on-primary)" strokeWidth="3" />
      <rect x="126" y="18" width="28" height="8" fill="var(--primary)" />
      <path d="M136 32h16M140 40h12M134 48h18" stroke="#6b7674" strokeWidth="2" />
      <rect x="6" y="18" width="55" height="22" fill="var(--secondary)" />
      <rect x="65" y="18" width="55" height="22" fill="var(--secondary)" />
      <path d="M22 29h18M81 29h18" stroke="var(--own-on-secondary, #b3261e)" strokeWidth="4" />
      {[46, 73].map((y) =>
        [6, 34.5, 63, 91.5].map((x) => (
          <g key={`${x} ${y}`}>
            <rect x={x} y={y} width="28.5" height="27" fill="none" stroke="#b8c2bf" />
            <circle cx={x + 14} cy={y + 10} r="6" fill="#9db5b1" />
            <path d={`M${x + 12} ${y + 21}h12`} stroke="#17211f" strokeWidth="2" />
          </g>
        )),
      )}
      <rect y="105" width="160" height="5" fill="var(--primary)" />
    </>
  ),
} satisfies Record<Theme, React.ReactNode>;

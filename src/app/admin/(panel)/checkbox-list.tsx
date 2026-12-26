import styles from "../admin.module.css";

type Props = {
  legend: string;
  name: string;
  items: { id: string; name: string }[];
  selected: string[];
  /** Shown when there is nothing to choose from. */
  empty: string;
};

export function CheckboxList({ legend, name, items, selected, empty }: Props) {
  return (
    // The key applies `selected` again after React clears the form.
    <fieldset key={selected.join()} className={styles.checkboxList}>
      <legend>{legend}</legend>
      {items.length === 0 && <p className={styles.hint}>{empty}</p>}
      {items.map((item) => (
        <label key={item.id} className={styles.checkbox}>
          <input
            type="checkbox"
            name={name}
            value={item.id}
            defaultChecked={selected.includes(item.id)}
          />
          {item.name}
        </label>
      ))}
    </fieldset>
  );
}

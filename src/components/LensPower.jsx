// Right / left eye powers. Uses a list when product.powers is filled in
// (data/contact-lenses/overrides.json), otherwise a checked text field.
export default function LensPower({ product, mode, onMode, values, errors, onChange }) {
  const eye = (key, label) => {
    const props = {
      id: `rx-${key}`,
      value: values[key],
      onChange: (e) => onChange(key, e.target.value),
      "aria-invalid": errors[key] ? "true" : undefined,
      "aria-describedby": errors[key] ? `rx-${key}-error` : "rx-hint",
    };
    return (
      <div className={errors[key] ? "field has-error" : "field"}>
        <label htmlFor={props.id}>{label}</label>
        {product.powers?.length ? (
          <select {...props}>
            <option value="">Select power</option>
            {product.powers.map((p) => <option key={p}>{p}</option>)}
          </select>
        ) : (
          <input type="text" placeholder="-2.50" autoComplete="off" maxLength={40} {...props} />
        )}
        {errors[key] && <p id={`rx-${key}-error`} className="field-error" role="alert">{errors[key]}</p>}
      </div>
    );
  };

  return (
    <fieldset className="rx">
      <legend>Lens power</legend>
      <div className="rx-modes">
        <label className="check"><input type="radio" name="rx-mode" checked={mode === "enter"} onChange={() => onMode("enter")} /><span>Enter my power</span></label>
        <label className="check"><input type="radio" name="rx-mode" checked={mode === "later"} onChange={() => onMode("later")} /><span>Confirm it with me later</span></label>
      </div>
      {mode === "enter" && (
        <>
          <div className="rx-eyes">
            {eye("right", "Right eye (OD)")}
            {eye("left", "Left eye (OS)")}
          </div>
          <p id="rx-hint" className="field-hint">
            Copy it from your contact lens prescription, including + or -. Enter 0.00 for no power.
            {product.powerRange ? ` Listed range: ${product.powerRange}.` : " We confirm your power is available before dispatch."}
          </p>
        </>
      )}
    </fieldset>
  );
}

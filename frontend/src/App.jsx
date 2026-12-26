import { useState } from "react";
import "./App.css";

const API_URL = "http://localhost:5000/predict";

const FIELDS = [
  { name: "Age", label: "Age", type: "number", min: 1, max: 120, unit: "years" },
  {
    name: "Sex",
    label: "Sex",
    type: "select",
    options: [["M", "Male"], ["F", "Female"]],
  },
  {
    name: "ChestPainType",
    label: "Chest pain type",
    type: "select",
    options: [
      ["ATA", "Atypical angina"],
      ["NAP", "Non-anginal pain"],
      ["ASY", "No symptoms"],
      ["TA", "Typical angina"],
    ],
  },
  { name: "RestingBP", label: "Resting blood pressure", type: "number", min: 50, max: 250, unit: "mm Hg" },
  { name: "Cholesterol", label: "Cholesterol", type: "number", min: 0, max: 700, unit: "mg/dl" },
  {
    name: "FastingBS",
    label: "Fasting blood sugar above 120 mg/dl",
    type: "select",
    options: [["0", "No"], ["1", "Yes"]],
  },
  {
    name: "RestingECG",
    label: "Resting ECG result",
    type: "select",
    options: [
      ["Normal", "Normal"],
      ["ST", "ST-T wave abnormality"],
      ["LVH", "Left ventricular hypertrophy"],
    ],
  },
  { name: "MaxHR", label: "Maximum heart rate", type: "number", min: 40, max: 230, unit: "bpm" },
  {
    name: "ExerciseAngina",
    label: "Chest pain during exercise",
    type: "select",
    options: [["N", "No"], ["Y", "Yes"]],
  },
  { name: "Oldpeak", label: "ST depression (Oldpeak)", type: "number", min: -3, max: 7, step: 0.1, unit: "mm" },
  {
    name: "ST_Slope",
    label: "ST segment slope",
    type: "select",
    options: [["Up", "Upsloping"], ["Flat", "Flat"], ["Down", "Downsloping"]],
  },
];

const INITIAL = {
  Age: "", Sex: "M", ChestPainType: "ATA", RestingBP: "", Cholesterol: "",
  FastingBS: "0", RestingECG: "Normal", MaxHR: "", ExerciseAngina: "N",
  Oldpeak: "", ST_Slope: "Up",
};

const EXAMPLE = {
  Age: "49", Sex: "F", ChestPainType: "NAP", RestingBP: "160", Cholesterol: "180",
  FastingBS: "0", RestingECG: "Normal", MaxHR: "156", ExerciseAngina: "N",
  Oldpeak: "1", ST_Slope: "Flat",
};

function Trace({ high }) {
  // A heartbeat line: calm when low risk, sharper when high risk.
  const peak = high ? 6 : 22;
  const d = `M0 30 L60 30 L70 ${peak} L80 52 L90 30 L150 30 L160 ${peak} L170 52 L180 30 L240 30 L250 ${peak} L260 52 L270 30 L320 30`;
  return (
    <svg className="trace" viewBox="0 0 320 60" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export default function App() {
  const [form, setForm] = useState(INITIAL);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Prediction failed");
      setResult(data);
    } catch (err) {
      setError(
        err.message === "Failed to fetch"
          ? "Can't reach the model server. Start the backend with: python app.py"
          : err.message
      );
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setForm(INITIAL);
    setResult(null);
    setError("");
  };

  const high = result?.prediction === 1;
  const pct = result ? Math.round(result.probability * 100) : 0;

  return (
    <main className="page">
      <header className="head">
        <Trace high={false} />
        <h1>HeartSense</h1>
        <p>
          Enter your clinical details and the model estimates whether heart
          disease is likely. It's a screening aid, not a diagnosis.
        </p>
      </header>

      <div className="layout">
        <form className="panel" onSubmit={submit}>
          <div className="grid">
            {FIELDS.map((f) => (
              <label key={f.name} className="field">
                <span>{f.label}</span>
                {f.type === "select" ? (
                  <select name={f.name} value={form[f.name]} onChange={update}>
                    {f.options.map(([v, l]) => (
                      <option key={v} value={v}>{l}</option>
                    ))}
                  </select>
                ) : (
                  <div className="num">
                    <input
                      name={f.name}
                      type="number"
                      required
                      min={f.min}
                      max={f.max}
                      step={f.step || 1}
                      value={form[f.name]}
                      onChange={update}
                    />
                    <em>{f.unit}</em>
                  </div>
                )}
              </label>
            ))}
          </div>

          <div className="actions">
            <button className="primary" type="submit" disabled={loading}>
              {loading ? "Checking…" : "Check my heart risk"}
            </button>
            <button type="button" className="ghost" onClick={() => setForm(EXAMPLE)}>
              Fill an example
            </button>
            <button type="button" className="ghost" onClick={reset}>
              Clear
            </button>
          </div>
        </form>

        <aside className={`panel result ${result ? (high ? "bad" : "good") : ""}`} aria-live="polite">
          {!result && !error && (
            <div className="empty">
              <Trace high={false} />
              <p>Your result will appear here once you submit the form.</p>
            </div>
          )}

          {error && <p className="error">{error}</p>}

          {result && (
            <>
              <Trace high={high} />
              <h2>{high ? "Heart disease is likely" : "Heart disease is unlikely"}</h2>
              <div className="meter" role="img" aria-label={`Risk ${pct} percent`}>
                <div style={{ width: `${pct}%` }} />
              </div>
              <p className="pct">{pct}% estimated probability</p>
              <p className="note">
                {high
                  ? "Please book an appointment with a cardiologist and share these values with them."
                  : "Keep up regular check-ups, exercise and a balanced diet. See a doctor if symptoms appear."}
              </p>
            </>
          )}
        </aside>
      </div>

      <footer>Consulting a doctor is always the safest chice.</footer>
    </main>
  );
}

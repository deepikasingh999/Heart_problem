import pickle

import joblib
import pandas as pd
from flask import Flask, jsonify, request
from flask_cors import CORS

app = Flask(__name__)
CORS(app)


def load(path):
    try:
        return joblib.load(path)
    except Exception:
        with open(path, "rb") as f:
            return pickle.load(f)


model = load("Logistic_heart.pkl")
columns = load("column.pkl")      # list of the 15 training columns, in order
scaler = load("scaler.pkl")       # must be a fitted StandardScaler / MinMaxScaler

SCALER_OK = hasattr(scaler, "transform")
if not SCALER_OK:
    print(
        "\n[!] scaler.pkl does not contain a fitted scaler (it holds: "
        f"{scaler!r}). Re-save it from your notebook, see README.\n"
    )

NUM_COLS = ["Age", "RestingBP", "Cholesterol", "FastingBS", "MaxHR", "Oldpeak"]
CAT_COLS = ["Sex", "ChestPainType", "RestingECG", "ExerciseAngina", "ST_Slope"]


def build_features(data):
    df = pd.DataFrame({c: [data[c]] for c in NUM_COLS + CAT_COLS})
    df = pd.get_dummies(df, columns=CAT_COLS).astype(float)
    return df.reindex(columns=columns, fill_value=0.0)  # same order as training


def apply_scaler(df):
    n = getattr(scaler, "n_features_in_", len(columns))
    if n == len(columns):            # scaler was fitted on all 15 columns
        return scaler.transform(df)
    if n == len(NUM_COLS):           # scaler was fitted on the 6 numeric columns only
        out = df.copy()
        out[NUM_COLS] = scaler.transform(df[NUM_COLS])
        return out.values
    raise ValueError(f"Scaler expects {n} features, which matches neither 15 nor 6.")


@app.get("/health")
def health():
    return jsonify(status="ok", scaler_ok=SCALER_OK)


@app.post("/predict")
def predict():
    if not SCALER_OK:
        return jsonify(
            error="scaler.pkl is not a fitted scaler (it only contains the text 'scaler'). "
                  "Re-save the real StandardScaler from your notebook and restart the server."
        ), 500

    data = request.get_json(force=True)
    try:
        for c in NUM_COLS:
            data[c] = float(data[c])
        X = apply_scaler(build_features(data))
        pred = int(model.predict(X)[0])
        proba = float(model.predict_proba(X)[0][1])
    except KeyError as e:
        return jsonify(error=f"Missing field: {e}"), 400
    except Exception as e:
        return jsonify(error=str(e)), 500

    return jsonify(prediction=pred, probability=round(proba, 4))


if __name__ == "__main__":
    app.run(port=5000, debug=True)

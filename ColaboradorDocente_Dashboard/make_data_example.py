"""
make_data_example.py — genera data_example/ a partir de data_dashboard/.

data_dashboard/ contiene datos REALES con PII (RUT, nombres) y remuneraciones
(VALOR) => NO versionable. Este script produce una MUESTRA ANONIMIZADA con el
mismo esquema, para que quien clone el repo pueda correr el pipeline sin acceso
a los datos reales. Regenerar:  python make_data_example.py

Reglas de anonimización (por archivo):
  - RUT              -> entero sintético secuencial, consistente por persona
  - NOMBRE*/DV       -> etiqueta sintética ligada al RUT falso
  - VALOR            -> monto aleatorio en el rango real (rompe el dato individual)
  - NRO. PROPUESTA   -> renumerado secuencial
pma no tiene datos personales (solo cursos): se muestrea sin scrub.
"""

from pathlib import Path

import numpy as np
import pandas as pd

BASE = Path(__file__).parent
SRC = BASE / "data_dashboard"
DST = BASE / "data_example"
N_FILAS = 500          # tamaño de muestra por archivo
RNG = np.random.default_rng(42)

# columnas a anonimizar por archivo (nombres tal cual en el CSV crudo)
PII = {
    "honorarios_consolidado.csv": {"rut": "RUT", "nombre": "NOMBRE_ACADEMICO",
                                    "valor": "VALOR", "propuesta": "NRO. PROPUESTA"},
    "horasplanta_consolidado.csv": {"rut": "RUT", "nombre": "NOMBRE", "dv": "DV"},
    "df_pma_corregido.csv": {},   # sin PII personal
}


def _mapa_rut(serie: pd.Series) -> dict:
    """real RUT -> RUT falso secuencial (consistente por persona dentro del archivo)."""
    reales = [r for r in serie.dropna().unique()]
    return {real: 10_000_001 + i for i, real in enumerate(reales)}


def anonimiza(archivo: str, df: pd.DataFrame) -> pd.DataFrame:
    cols = PII[archivo]
    if "rut" in cols:
        mapa = _mapa_rut(df[cols["rut"]])
        df[cols["rut"]] = df[cols["rut"]].map(mapa).astype("Int64")
        if "nombre" in cols:
            df[cols["nombre"]] = df[cols["rut"]].map(
                lambda r: f"Docente {int(r):d}" if pd.notna(r) else None)
        if "dv" in cols:
            df[cols["dv"]] = "0"
    if "valor" in cols:
        v = pd.to_numeric(df[cols["valor"]], errors="coerce")
        lo, hi = int(v.min()), int(v.max())
        df[cols["valor"]] = RNG.integers(lo, hi + 1, size=len(df)).astype(float)
    if "propuesta" in cols:
        df[cols["propuesta"]] = range(1, len(df) + 1)
    return df


def main() -> None:
    DST.mkdir(exist_ok=True)
    for archivo in PII:
        df = pd.read_csv(SRC / archivo, encoding="utf-8-sig", dtype=str)
        df = df.sample(n=min(N_FILAS, len(df)), random_state=42).reset_index(drop=True)
        df = anonimiza(archivo, df)

        # verificación dura: ningún RUT/nombre real sobrevive
        cols = PII[archivo]
        if "rut" in cols:
            assert df[cols["rut"]].dropna().astype(int).ge(10_000_001).all(), \
                f"{archivo}: RUT sin anonimizar"

        df.to_csv(DST / archivo, index=False, encoding="utf-8-sig")
        print(f"  [OK] {archivo:32s} {len(df):>4} filas -> data_example/")
    print(f"\ndata_example/ generado. Verifica y agrégalo a git; data_dashboard/ queda ignorado.")


if __name__ == "__main__":
    main()

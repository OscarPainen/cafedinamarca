"""
pipeline.py — ETL local para el dashboard de docencia.

Flujo:
    data_dashboard/*.csv  →  [limpieza con pandas]  →  dashboard.duckdb (una tabla por archivo)

Ejecuta:  python pipeline.py
Vuelve a ejecutarlo cada vez que dejes CSV nuevos (o actualizados) en data_dashboard/.
Es idempotente: reconstruye las tablas desde cero, así que no duplica datos.
"""

import re
import unicodedata
from pathlib import Path

import duckdb
import pandas as pd

# --- Configuración: qué archivo va a qué tabla ------------------------------
# Si mañana agregas otro CSV, solo súmalo a este diccionario.
BASE = Path(__file__).parent
DATA_DIR = BASE / "data_dashboard"
DB_PATH = BASE / "dashboard.duckdb"

ARCHIVOS = {
    "df_pma_corregido.csv": "pma",
    "honorarios_consolidado.csv": "honorarios",
    "horasplanta_consolidado.csv": "horas_planta",
}


# --- PASO 1: normalizar nombres de columna ----------------------------------
# "NOMBRE CURSO" / "MÁS DEL 50% CURSOS" -> "nombre_curso" / "mas_del_50_cursos"
# Así en SQL y en el dashboard escribes columnas sin acentos ni espacios.
def normaliza(col: str) -> str:
    col = col.replace("﻿", "")  # quita el BOM que traen los CSV de Excel
    # separa acentos y descártalos (á -> a)
    col = "".join(c for c in unicodedata.normalize("NFKD", col) if not unicodedata.combining(c))
    col = col.strip().lower()
    col = re.sub(r"[^\w]+", "_", col)  # todo lo que no sea letra/número -> _
    return col.strip("_")


# --- PASO 2: leer y limpiar un CSV ------------------------------------------
def limpia(df: pd.DataFrame) -> pd.DataFrame:
    """Normaliza cabeceras y tipos de un df leído como texto.
    Extraído de carga_csv para que ingesta/ use exactamente la misma limpieza."""
    df.columns = [normaliza(c) for c in df.columns]

    # 2a. quita espacios sobrantes en celdas de texto
    for c in df.columns:
        if df[c].dtype == object or pd.api.types.is_string_dtype(df[c]):
            df[c] = df[c].astype("string").str.strip()

    # 2b. columnas tipo RUT vienen como "15230783.0" (float exportado): déjalas enteras
    for c in df.columns:
        if c == "rut":
            df[c] = pd.to_numeric(df[c], errors="coerce").astype("Int64")

    # 2c. convierte a número lo que sea numérico (horas, valores, inscritos...)
    #     Regla simple: si >90% de los valores no vacíos parsean a número, es columna numérica.
    for c in df.columns:
        if c == "rut":
            continue
        serie = pd.to_numeric(df[c], errors="coerce")
        no_vacios = df[c].notna().sum()
        if no_vacios > 0 and serie.notna().sum() / no_vacios > 0.9:
            df[c] = serie

    # 2d. descarta filas completamente vacías
    return df.dropna(how="all")


def carga_csv(path: Path) -> pd.DataFrame:
    # utf-8-sig maneja el BOM automáticamente
    return limpia(pd.read_csv(path, encoding="utf-8-sig", dtype=str, keep_default_na=True))


# --- PASO 3: cargar todo a DuckDB -------------------------------------------
def main():
    con = duckdb.connect(str(DB_PATH))
    resumen = []

    for archivo, tabla in ARCHIVOS.items():
        path = DATA_DIR / archivo
        if not path.exists():
            print(f"[  omitido ] {archivo} no está en data_dashboard/")
            continue

        df = carga_csv(path)

        # CREATE OR REPLACE = reconstruye la tabla, no acumula ejecuciones viejas
        con.execute(f"CREATE OR REPLACE TABLE {tabla} AS SELECT * FROM df")
        n = con.execute(f"SELECT COUNT(*) FROM {tabla}").fetchone()[0]

        assert n > 0, f"La tabla {tabla} quedó vacía — revisa {archivo}"
        resumen.append((tabla, n, len(df.columns)))
        print(f"[  cargado ] {tabla:14s} {n:>6} filas, {len(df.columns)} columnas")

    con.close()
    print(f"\nListo -> {DB_PATH.name}")
    print("Ahora corre:  streamlit run app.py")
    return resumen


if __name__ == "__main__":
    main()

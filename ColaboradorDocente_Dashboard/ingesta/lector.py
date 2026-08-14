"""
ingesta/lector.py — lectura de un archivo subido o soltado (Fase 1).

    archivo (.csv/.xlsx/.xls) -> DataFrame canónico + qué se detectó y renombró

Todo se lee como texto y se limpia con pipeline.limpia() —la MISMA función que
usa el ETL actual— para que un archivo cargado por la UI y uno procesado por el
pipeline queden idénticos. xlsx vía calamine (más rápido que openpyxl).
"""

from __future__ import annotations

import hashlib
from dataclasses import dataclass, field
from pathlib import Path

import pandas as pd

from ingesta.contratos import CONTRATOS, FuenteContrato, aplicar_alias, detectar_fuente
from pipeline import limpia, normaliza

EXTENSIONES = {".csv", ".xlsx", ".xls"}


@dataclass
class ArchivoLeido:
    nombre: str
    sha256: str
    fuente: str | None                       # None = ambigua, la UI debe preguntar
    contrato: FuenteContrato | None
    df: pd.DataFrame                         # ya con nombres canónicos
    puntajes: dict[str, float] = field(default_factory=dict)
    renombradas: dict[str, str] = field(default_factory=dict)   # drift aplicado
    desconocidas: list[str] = field(default_factory=list)       # columnas fuera del contrato
    faltantes: list[str] = field(default_factory=list)          # requeridas ausentes


def sha256(datos: bytes) -> str:
    return hashlib.sha256(datos).hexdigest()


def _a_dataframe(nombre: str, datos: bytes) -> pd.DataFrame:
    """Lee bytes como texto puro. La coerción de tipos la hace pipeline.limpia()."""
    import io

    ext = Path(nombre).suffix.lower()
    if ext not in EXTENSIONES:
        raise ValueError(f"extensión no soportada: {ext or '(sin extensión)'} "
                         f"— usa {', '.join(sorted(EXTENSIONES))}")
    if ext == ".csv":
        return pd.read_csv(io.BytesIO(datos), encoding="utf-8-sig", dtype=str,
                           keep_default_na=True)
    # calamine: lector Rust, ~5-10x openpyxl y sin dependencias de Excel.
    return pd.read_excel(io.BytesIO(datos), dtype=str, engine="calamine")


def leer(nombre: str, datos: bytes, fuente: str | None = None) -> ArchivoLeido:
    """Lee, limpia, detecta la fuente y mapea alias. No toca la base de datos.

    `fuente` fuerza el contrato (la UI lo pasa cuando la detección fue ambigua)."""
    df = limpia(_a_dataframe(nombre, datos))
    cols = list(df.columns)

    detectada, puntajes = detectar_fuente(cols)
    fid = fuente or detectada
    if fid is not None and fid not in CONTRATOS:
        raise ValueError(f"fuente desconocida: {fid!r}")
    if fid is None:
        return ArchivoLeido(nombre, sha256(datos), None, None, df, puntajes)

    contrato = CONTRATOS[fid]
    renombres, desconocidas = aplicar_alias(cols, contrato)
    if renombres:
        df = df.rename(columns=renombres)
    faltantes = [c for c in contrato.columnas_requeridas if c not in df.columns]

    return ArchivoLeido(nombre=nombre, sha256=sha256(datos), fuente=fid, contrato=contrato,
                        df=df, puntajes=puntajes, renombradas=renombres,
                        desconocidas=desconocidas, faltantes=faltantes)


def leer_ruta(path: str | Path, fuente: str | None = None) -> ArchivoLeido:
    p = Path(path)
    return leer(p.name, p.read_bytes(), fuente)


def escanear(carpeta: str | Path) -> list[Path]:
    """Archivos ingeribles en la carpeta de entrada (drop folder, F0 §5)."""
    d = Path(carpeta)
    return sorted(p for p in d.glob("*") if p.suffix.lower() in EXTENSIONES) if d.is_dir() else []


if __name__ == "__main__":  # self-check contra los CSV reales (ponytail)
    import io

    from ingesta.contratos import derivar_periodos

    raiz = Path(__file__).parent.parent
    esperado = {"df_pma_corregido.csv": "pma",
                "honorarios_consolidado.csv": "honorarios",
                "horasplanta_consolidado.csv": "planta"}
    for archivo, fid in esperado.items():
        a = leer_ruta(raiz / "data_dashboard" / archivo)
        assert a.fuente == fid, (archivo, a.fuente, a.puntajes)
        assert not a.faltantes, (archivo, a.faltantes)
        assert not a.desconocidas, (archivo, a.desconocidas)
        periodos = derivar_periodos(a.contrato, a.df)
        # clave natural + ordinal técnico => unicidad garantizada
        dup = int(a.df.groupby(a.contrato.clave_natural, dropna=False).size().gt(1).sum())
        print(f"  {fid:11s} {len(a.df):>6} filas · {len(periodos)} periodos "
              f"({periodos[0]}..{periodos[-1]}) · grupos de clave repetidos: {dup}")

    # drift real: archivo "de 2027" con columnas renombradas -> mismo canónico.
    a = leer_ruta(raiz / "data_dashboard" / "df_pma_corregido.csv")
    # 'AÑO' no necesita alias: normaliza() ya quita tildes -> 'ano'.
    d = a.df.rename(columns={"ano": "AÑO", "horas_total": "hrs_total", "seccion": "nro_seccion"})
    esperados = {"hrs_total": "horas_total", "nro_seccion": "seccion"}

    b = leer("futuro_2027.csv", d.to_csv(index=False).encode("utf-8-sig"))
    assert b.fuente == "pma" and b.renombradas == esperados, (b.fuente, b.renombradas)
    assert not b.faltantes and not b.desconocidas and len(b.df) == len(a.df)

    # mismo drift en xlsx (ruta calamine). Escribir xlsx pide openpyxl; solo test.
    try:
        buf = io.BytesIO()
        d.head(50).to_excel(buf, index=False)
    except ImportError:
        print("  (xlsx omitido: falta openpyxl, solo necesario para escribir el fixture)")
    else:
        x = leer("futuro_2027.xlsx", buf.getvalue())
        assert x.fuente == "pma" and x.renombradas == esperados, (x.fuente, x.renombradas)
        assert len(x.df) == 50 and not x.faltantes

    assert normaliza("MÁS DEL 50% CURSOS") == "mas_del_50_cursos"
    print("lector OK: csv + xlsx(calamine) + drift de columnas")

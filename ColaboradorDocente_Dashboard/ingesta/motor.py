"""
ingesta/motor.py — staging + validación + preview de impacto (Fase 2).

    ingerir(nombre, bytes) -> ReporteIngesta        # NO escribe nada en el almacén

Staging vive en una conexión DuckDB **en memoria**: el preview debe poder correrse
con el dashboard abierto, y DuckDB admite un solo escritor. La única lectura del
almacén real es read_only (conteos vigentes y ledger). El commit (Fase 3) es el
único que toma la conexión exclusiva.

Flags: nivel 'error' bloquea el commit; 'aviso' se muestra y deja continuar.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

import duckdb
import pandas as pd

from ingesta.contratos import (ANO_MAX, ANO_MIN, FuenteContrato, claves_vigencia,
                               derivar_periodos)
from ingesta.lector import ArchivoLeido, leer

DB_PATH = Path(__file__).parent.parent / "dashboard.duckdb"

# Valores de negocio conocidos (§3.3). Son referencias, no verdades: el archivo
# real trae 49 factores distintos, por eso 'factor_esperado' es aviso, no error.
FACTORES_ESPERADOS = {4.63, 6.0}
MER1000_VALOR = 43101.0


@dataclass
class Flag:
    id: str
    nivel: str                       # "error" (bloquea) | "aviso"
    mensaje: str
    n: int = 0
    muestra: pd.DataFrame | None = None


@dataclass
class ReporteIngesta:
    archivo: str
    sha256: str
    fuente: str | None
    contrato: FuenteContrato | None
    n_filas: int = 0
    periodos: list[str] = field(default_factory=list)
    claves: list[str] = field(default_factory=list)      # unidades de vigencia
    impacto: pd.DataFrame | None = None                  # una fila por clave de vigencia
    esquema: dict = field(default_factory=dict)          # renombradas / desconocidas / faltantes
    cuadratura: dict = field(default_factory=dict)
    flags: list[Flag] = field(default_factory=list)
    ya_cargado: dict | None = None                       # carga previa con el mismo sha256
    df: pd.DataFrame | None = None                       # staging listo para commit (con _dup_idx)

    @property
    def bloqueado(self) -> bool:
        return self.ya_cargado is not None or any(f.nivel == "error" for f in self.flags)

    @property
    def errores(self) -> list[Flag]:
        return [f for f in self.flags if f.nivel == "error"]

    @property
    def avisos(self) -> list[Flag]:
        return [f for f in self.flags if f.nivel == "aviso"]


# --- Almacén: lecturas read_only (tolerante a que el ledger aún no exista) ----
def _con_lectura() -> duckdb.DuckDBPyConnection | None:
    if not DB_PATH.exists():
        return None
    return duckdb.connect(str(DB_PATH), read_only=True)


def _existe(con, tabla: str) -> bool:
    return bool(con.execute(
        "SELECT 1 FROM information_schema.tables WHERE table_name = ?", [tabla]).fetchone())


def expr_clave_vigencia(contrato: FuenteContrato) -> str:
    """SQL que reproduce la clave de vigencia sobre la tabla canónica.
    Deriva del contrato: no hay reglas de periodo escritas dos veces."""
    if contrato.grano_vigencia == "ano":
        return "CAST(ano AS VARCHAR)"
    _, arg = contrato.regla_periodo.split(":", 1)
    ca, cs = arg.split(",")
    return f"CAST({ca} AS VARCHAR) || '-S' || CAST({cs} AS VARCHAR)"


def estado_almacen(fuente: str | None = None) -> pd.DataFrame:
    """Resumen por fuente: periodos disponibles, filas y última carga (UI, F4)."""
    from ingesta.contratos import CONTRATOS
    con = _con_lectura()
    filas = []
    if con is None:
        return pd.DataFrame(filas)
    hay_ledger = _existe(con, "carga_registro")
    for fid, c in CONTRATOS.items():
        if fuente and fid != fuente or not _existe(con, c.tabla):
            continue
        k = expr_clave_vigencia(c)
        n, claves = con.execute(
            f"SELECT COUNT(*), list_sort(list(DISTINCT {k})) FROM {c.tabla}").fetchone()
        ult = con.execute(
            "SELECT max(ts) FROM carga_registro WHERE fuente = ? AND estado = 'vigente'",
            [fid]).fetchone()[0] if hay_ledger else None
        filas.append({"fuente": fid, "label": c.label, "tabla": c.tabla, "filas": n,
                      "claves_vigencia": claves or [], "ultima_carga": ult})
    con.close()
    return pd.DataFrame(filas)


# --- Validaciones -------------------------------------------------------------
def _muestra(df: pd.DataFrame, mask, cols: list[str]) -> pd.DataFrame:
    cols = [c for c in cols if c in df.columns]
    return df.loc[mask, cols].head(10)


def _valida(rep: ReporteIngesta, a: ArchivoLeido, df: pd.DataFrame,
            stg: duckdb.DuckDBPyConnection) -> None:
    c, add = rep.contrato, rep.flags.append
    reglas = set(c.validaciones)

    if "columnas_requeridas" in reglas and a.faltantes:
        add(Flag("columnas_requeridas", "error",
                 f"Faltan columnas requeridas: {', '.join(a.faltantes)}", len(a.faltantes)))
        return                                  # sin esquema no tiene sentido seguir

    if "tipos_coercibles" in reglas:
        for col, tipo in c.columnas.items():
            if col not in df.columns or tipo == "texto":
                continue
            s = df[col]
            malas = pd.to_numeric(s, errors="coerce").isna() & s.notna() \
                if tipo in ("entero", "numero") else \
                pd.to_datetime(s, errors="coerce", format="mixed").isna() & s.notna()
            if malas.any():
                nivel = "error" if col in c.columnas_requeridas else "aviso"
                add(Flag("tipos_coercibles", nivel,
                         f"{int(malas.sum())} valores de «{col}» no son {tipo}",
                         int(malas.sum()), _muestra(df, malas, [col] + c.clave_natural)))

    if "periodo_derivable" in reglas and not rep.periodos:
        add(Flag("periodo_derivable", "error",
                 "No se pudo derivar ningún periodo del archivo"))

    if "periodo_en_rango" in reglas:
        fuera = [p for p in rep.periodos if not (ANO_MIN <= int(p.split("-")[0]) <= ANO_MAX)]
        if fuera:
            add(Flag("periodo_en_rango", "error",
                     f"Periodos fuera del rango {ANO_MIN}-{ANO_MAX}: {', '.join(fuera)}",
                     len(fuera)))

    if "clave_sin_nulos" in reglas:
        for col in c.clave_natural:
            if col not in df.columns:
                continue
            n = int(df[col].isna().sum())
            if n:
                # nula en columna requerida = no identificable -> bloquea.
                nivel = "error" if col in c.columnas_requeridas else "aviso"
                add(Flag("clave_sin_nulos", nivel,
                         f"{n} filas con «{col}» nulo (columna de clave)", n,
                         _muestra(df, df[col].isna(), c.clave_natural)))

    if "clave_unica" in reglas:
        dup = df.duplicated(subset=[x for x in c.clave_natural if x in df.columns], keep=False)
        if dup.any():
            add(Flag("clave_unica", "aviso",
                     f"{int(dup.sum())} filas comparten clave natural "
                     f"(se desempatan con _dup_idx)", int(dup.sum()),
                     _muestra(df, dup, c.clave_natural)))

    if "duplicados_exactos" in reglas:
        dup = df.drop(columns=["_dup_idx"]).duplicated(keep="first")
        if dup.any():
            monto = float(pd.to_numeric(df.loc[dup, c.metrica_control],
                                        errors="coerce").sum())
            add(Flag("duplicados_exactos", "aviso",
                     f"{int(dup.sum())} filas idénticas repetidas en el archivo "
                     f"({c.metrica_control} asociado: {monto:,.0f})".replace(",", "."),
                     int(dup.sum()), _muestra(df, dup, c.clave_natural + [c.metrica_control])))

    if "metrica_no_negativa" in reglas:
        m = pd.to_numeric(df[c.metrica_control], errors="coerce")
        if (m < 0).any():
            add(Flag("metrica_no_negativa", "aviso",
                     f"{int((m < 0).sum())} filas con «{c.metrica_control}» negativo",
                     int((m < 0).sum()), _muestra(df, m < 0, c.clave_natural + [c.metrica_control])))

    if "factor_esperado" in reglas and "factor" in df.columns:
        f = pd.to_numeric(df["factor"], errors="coerce")
        raro = f.notna() & ~f.isin(FACTORES_ESPERADOS)
        if raro.any():
            add(Flag("factor_esperado", "aviso",
                     f"{int(raro.sum())} filas con FACTOR fuera de "
                     f"{sorted(FACTORES_ESPERADOS)} ({f[raro].nunique()} valores distintos)",
                     int(raro.sum()), _muestra(df, raro, ["factor", "sigla", "valor"])))

    if "mer1000_valor" in reglas and "sigla" in df.columns:
        v = pd.to_numeric(df.get("valor"), errors="coerce")
        mer = (df["sigla"] == "MER1000") & v.notna() & (v != MER1000_VALOR)
        if mer.any():
            add(Flag("mer1000_valor", "aviso",
                     f"{int(mer.sum())} filas MER1000 con VALOR distinto de {MER1000_VALOR:,.0f}"
                     .replace(",", "."), int(mer.sum()),
                     _muestra(df, mer, ["sigla", "valor", "rut"])))

    if "fechas_invertidas" in reglas and "semestres_detalle" in df.columns:
        inv = df["semestres_detalle"].fillna("").str.contains("FECHAS_INVERTIDAS")
        if inv.any():
            add(Flag("fechas_invertidas", "aviso",
                     f"{int(inv.sum())} filas marcadas FECHAS_INVERTIDAS "
                     f"(no se cargan como periodo)", int(inv.sum()),
                     _muestra(df, inv, ["nro_propuesta", "inicio", "termino"])))

    if "seccion_multi_unidad" in reglas:
        g = df.groupby(["ano", "semestre", "rut", "sigla", "seccion"],
                       dropna=False)["unidad_que_dicta"].transform("nunique")
        if (g > 1).any():
            add(Flag("seccion_multi_unidad", "aviso",
                     f"{int((g > 1).sum())} filas: misma sección atribuida a >1 unidad "
                     f"(sus horas se cuentan dos veces)", int((g > 1).sum()),
                     _muestra(df, g > 1, ["ano", "semestre", "rut", "sigla", "unidad_que_dicta"])))

    if "cuadratura" in reglas:
        col = c.metrica_control
        total_pd = float(pd.to_numeric(df[col], errors="coerce").sum())
        total_stg = stg.execute(f"SELECT COALESCE(SUM({col}), 0) FROM staging").fetchone()[0]
        n_stg = stg.execute("SELECT COUNT(*) FROM staging").fetchone()[0]
        delta = float(total_stg) - total_pd
        rep.cuadratura = {"metrica": col, "total_archivo": total_pd,
                          "total_staging": float(total_stg), "delta": delta,
                          "filas_archivo": len(df), "filas_staging": int(n_stg)}
        if abs(delta) > 0.01 or n_stg != len(df):
            add(Flag("cuadratura", "error",
                     f"Descuadre al normalizar: {len(df)}→{n_stg} filas, "
                     f"Σ{col} {total_pd:,.0f}→{float(total_stg):,.0f}".replace(",", ".")))


# --- Impacto ------------------------------------------------------------------
def _clave_por_fila(contrato: FuenteContrato, df: pd.DataFrame) -> pd.Series:
    """Clave de vigencia de cada fila del archivo (año, o 'AAAA-Sn')."""
    if contrato.grano_vigencia == "ano":
        return df["ano"].astype("string")
    _, arg = contrato.regla_periodo.split(":", 1)
    ca, cs = arg.split(",")
    return df[ca].astype("string") + "-S" + df[cs].astype("string")


def _impacto(rep: ReporteIngesta, df: pd.DataFrame) -> pd.DataFrame:
    """Por clave de vigencia: qué trae el archivo vs qué hay vigente hoy."""
    c = rep.contrato
    col = c.metrica_control
    nuevo = (df.assign(_k=_clave_por_fila(c, df), _m=pd.to_numeric(df[col], errors="coerce"))
               .groupby("_k", dropna=False)
               .agg(filas_archivo=("_k", "size"), metrica_archivo=("_m", "sum")))

    actual = pd.DataFrame(columns=["filas_actuales", "metrica_actual"])
    con = _con_lectura()
    if con is not None and _existe(con, c.tabla):
        k = expr_clave_vigencia(c)
        actual = con.execute(
            f"SELECT {k} AS _k, COUNT(*) AS filas_actuales, "
            f"COALESCE(SUM({col}), 0) AS metrica_actual FROM {c.tabla} GROUP BY 1"
        ).fetchdf().set_index("_k")
    if con is not None:
        con.close()

    out = nuevo.join(actual, how="left").fillna({"filas_actuales": 0, "metrica_actual": 0})
    out["accion"] = out["filas_actuales"].gt(0).map({True: "reemplaza", False: "nuevo"})
    out["delta_filas"] = out["filas_archivo"] - out["filas_actuales"]
    out["delta_metrica"] = out["metrica_archivo"] - out["metrica_actual"]
    return out.reset_index(names="clave").sort_values("clave")


# --- API ----------------------------------------------------------------------
def ingerir(nombre: str, datos: bytes, fuente: str | None = None) -> ReporteIngesta:
    """Lee, valida y previsualiza el impacto. No escribe en el almacén."""
    a = leer(nombre, datos, fuente)
    rep = ReporteIngesta(archivo=a.nombre, sha256=a.sha256, fuente=a.fuente, contrato=a.contrato,
                         esquema={"renombradas": a.renombradas, "desconocidas": a.desconocidas,
                                  "faltantes": a.faltantes})
    if a.contrato is None:
        rep.flags.append(Flag("fuente_ambigua", "error",
                              "No se pudo identificar la fuente; elígela manualmente. "
                              f"Coincidencia: { ({k: f'{v:.0%}' for k, v in a.puntajes.items()}) }"))
        return rep

    c, df = a.contrato, a.df.copy()
    rep.n_filas = len(df)

    # ¿ya se cargó este archivo? (idempotencia por hash, §3.4)
    con = _con_lectura()
    if con is not None and _existe(con, "carga_registro"):
        prev = con.execute(
            "SELECT load_id, ts, estado FROM carga_registro WHERE sha256_archivo = ? "
            "ORDER BY ts DESC LIMIT 1", [a.sha256]).fetchone()
        if prev:
            rep.ya_cargado = {"load_id": prev[0], "ts": prev[1], "estado": prev[2]}
    if con is not None:
        con.close()

    # ordinal técnico: la clave natural no siempre es única físicamente (F1).
    presentes = [x for x in c.clave_natural if x in df.columns]
    df["_dup_idx"] = df.groupby(presentes, dropna=False).cumcount() if presentes else 0

    # staging en memoria: mismos tipos que tendrá la tabla canónica.
    stg = duckdb.connect(":memory:")
    stg.register("df_in", df)
    stg.execute("CREATE TABLE staging AS SELECT * FROM df_in")

    try:
        rep.periodos = derivar_periodos(c, df)
    except Exception as e:                      # columna de periodo ausente/ilegible
        rep.flags.append(Flag("periodo_derivable", "error", f"Periodo no derivable: {e}"))
    rep.claves = claves_vigencia(c, rep.periodos)

    _valida(rep, a, df, stg)
    if not rep.errores:
        rep.impacto = _impacto(rep, df)
    rep.df = df
    stg.close()
    return rep


def ingerir_ruta(path: str | Path, fuente: str | None = None) -> ReporteIngesta:
    p = Path(path)
    return ingerir(p.name, p.read_bytes(), fuente)


def resumen(rep: ReporteIngesta) -> str:
    """Una línea por reporte (CLI / logs)."""
    if rep.contrato is None:
        return f"{rep.archivo}: fuente no identificada"
    est = "BLOQUEADO" if rep.bloqueado else "listo"
    return (f"{rep.archivo}: {rep.fuente} · {rep.n_filas} filas · "
            f"{len(rep.periodos)} periodos · {len(rep.errores)}E/{len(rep.avisos)}A · {est}")


if __name__ == "__main__":  # self-check contra los archivos reales (ponytail)
    raiz = Path(__file__).parent.parent
    reps = {}
    for archivo in ("df_pma_corregido.csv", "honorarios_consolidado.csv",
                    "horasplanta_consolidado.csv"):
        r = ingerir_ruta(raiz / "data_dashboard" / archivo)
        reps[r.fuente] = r
        print(" ", resumen(r))
        for f in r.flags:
            print(f"      [{f.nivel:5s}] {f.id}: {f.mensaje}")
        print("      impacto:", r.impacto[["clave", "filas_archivo", "filas_actuales",
                                           "accion"]].to_dict("records"))

    # sin errores: los 3 archivos reales deben poder comitearse
    for fid, r in reps.items():
        assert not r.errores, (fid, [f.mensaje for f in r.errores])
        assert r.cuadratura["delta"] == 0 and not r.impacto.empty, fid

    # hallazgos de F1 detectados como avisos, con los números medidos
    ids = {f.id: f for f in reps["honorarios"].flags}
    assert ids["duplicados_exactos"].n == 604, ids["duplicados_exactos"].n
    assert "factor_esperado" in ids and "fechas_invertidas" in ids
    assert {f.id: f.n for f in reps["planta"].flags}["seccion_multi_unidad"] == 32

    # el archivo actual reemplaza lo que ya está cargado (no duplica)
    assert set(reps["pma"].impacto["accion"]) == {"reemplaza"}
    # honorarios: vigencia por AÑO (3 claves, no 6 periodos)
    assert reps["honorarios"].claves == ["2024", "2025", "2026"], reps["honorarios"].claves

    # fuente ambigua -> error bloqueante, sin adivinar
    amb = ingerir("raro.csv", b"col_a,col_b\n1,2\n")
    assert amb.fuente is None and amb.bloqueado and amb.errores[0].id == "fuente_ambigua"

    # esquema roto -> bloquea antes de tocar nada
    roto = ingerir("pma_roto.csv", b"sem,sigla,seccion,horas_total\n1,ABC,1,10\n", fuente="pma")
    assert roto.bloqueado and roto.errores[0].id == "columnas_requeridas"
    print("motor OK: validaciones, cuadratura, impacto y bloqueos")

"""
charts/engine.py — construcción de series (SQL push-down a DuckDB) + dispatcher.

Ninguna función trae la tabla completa a pandas: la agregación se hace en DuckDB
y solo vuelve la serie ya agregada. Identificadores (métrica/dim/agg) se validan
contra whitelist; los valores de filtro van como parámetros (§8).
"""

from __future__ import annotations

import duckdb
import pandas as pd
import plotly.graph_objects as go

from charts import archetypes as A
from charts.spec import ChartSpec
from semantic.catalog import DIMENSIONES, METRICAS

_AGG_SQL = {"sum": "SUM", "mean": "AVG", "count": "COUNT", "first": "first"}
_COLS_OK = set(DIMENSIONES) | set(METRICAS) | {"periodo", "ano", "semestre", "origen"}


def _col(c: str) -> str:
    if c not in _COLS_OK:
        raise ValueError(f"columna no permitida: {c!r}")
    return c


def _agg(agg: str, col: str) -> str:
    if agg not in _AGG_SQL:
        raise ValueError(f"agregación no permitida: {agg!r}")
    return f"{_AGG_SQL[agg]}({_col(col)})"


def _where(spec: ChartSpec, metrica_notnull: bool = True) -> tuple[str, list]:
    clauses, params = [], []
    # en la apilada cruzada por 'origen' no se fija un único origen
    cross = spec.arquetipo == "composicion_apilada" and spec.dimension_serie == "origen"
    if not cross:
        clauses.append("origen = ?")
        params.append(spec.origen)
    for col, vals in spec.filtros.items():
        _col(col)
        if not vals:
            continue
        clauses.append(f"{col} IN ({','.join('?' * len(vals))})")
        params.extend(vals)
    if metrica_notnull:  # flujo por conteo no exige métrica no nula (mide presencia)
        clauses.append(f"{_col(spec.metrica)} IS NOT NULL")
    return " AND ".join(clauses), params


def _clave_cols(spec: ChartSpec) -> list[str]:
    cols = [spec.clave] if isinstance(spec.clave, str) else list(spec.clave)
    for c in cols:
        _col(c)
    return cols


def _clave_expr(cols: list[str]) -> str:
    if len(cols) == 1:
        return _col(cols[0])
    return " || '§' || ".join(f"CAST({_col(c)} AS VARCHAR)" for c in cols)


def construir_serie(con: duckdb.DuckDBPyConnection, spec: ChartSpec) -> pd.DataFrame:
    """Ejecuta el SQL parametrizado y devuelve la serie ya agregada."""
    where, params = _where(spec)
    m = _agg(spec.agregacion, spec.metrica)

    if spec.arquetipo in ("evolucion", "evolucion_variacion"):
        sql = (f"SELECT periodo, ano, semestre, {m} AS {spec.metrica} "
               f"FROM v_hechos WHERE {where} "
               f"GROUP BY periodo, ano, semestre ORDER BY ano, semestre")

    elif spec.arquetipo == "composicion_apilada":
        d = _col(spec.dimension_serie)
        sql = (f"SELECT periodo, ano, semestre, {d} AS serie, {m} AS {spec.metrica} "
               f"FROM v_hechos WHERE {where} "
               f"GROUP BY periodo, ano, semestre, {d} ORDER BY ano, semestre")

    elif spec.arquetipo == "relacion_2metricas":
        m2 = _agg(spec.agregacion, spec.metrica_2)
        sql = (f"SELECT periodo, ano, semestre, {m} AS {spec.metrica}, {m2} AS {spec.metrica_2} "
               f"FROM v_hechos WHERE {where} "
               f"GROUP BY periodo, ano, semestre ORDER BY ano, semestre")

    elif spec.arquetipo == "atipicos":
        d = _col(spec.dimension_serie)
        sql = (f"SELECT {d} AS entidad, {m} AS {spec.metrica} "
               f"FROM v_hechos WHERE {where} "
               f"GROUP BY {d} ORDER BY 2 DESC")

    elif spec.arquetipo == "flujo_entidades":
        return _serie_flujo(con, spec)
    else:
        raise ValueError(f"arquetipo desconocido: {spec.arquetipo}")

    return con.execute(sql, params).fetchdf()


def _serie_flujo(con: duckdb.DuckDBPyConnection, spec: ChartSpec) -> pd.DataFrame:
    """Análisis de conjuntos sobre la serie temporal (arquetipo 6). Toda la
    clasificación nuevos/repetidos/salientes se empuja a SQL; a pandas solo
    vuelve una fila por periodo. periodo_idx = orden temporal global (año,sem)."""
    cols = _clave_cols(spec)
    clave = _clave_expr(cols)
    where, params = _where(spec, metrica_notnull=False)
    for c in cols:
        where += f" AND {c} IS NOT NULL"
    masa = f"SUM({_col(spec.metrica_masa)})" if spec.medida_flujo == "suma" else "1"

    # "nuevo" = no estaba en t-1 (adyacente) o nunca antes (primera aparición).
    repetido = ("cur.pidx > MIN(cur.pidx) OVER (PARTITION BY cur.clave)"
                if spec.semantica_nuevo == "primera_aparicion"
                else "EXISTS (SELECT 1 FROM idx p WHERE p.clave = cur.clave AND p.pidx = cur.pidx - 1)")

    sql = f"""
    WITH base AS (
        SELECT {clave} AS clave, periodo, ano, semestre, {masa} AS masa
        FROM v_hechos WHERE {where}
        GROUP BY clave, periodo, ano, semestre
    ),
    idx AS (
        SELECT clave, periodo, ano, semestre, masa,
               DENSE_RANK() OVER (ORDER BY ano, semestre) AS pidx
        FROM base
    ),
    periodos AS (SELECT DISTINCT periodo, ano, semestre, pidx FROM idx),
    clasif AS (
        SELECT cur.pidx, cur.masa, ({repetido}) AS repetido FROM idx cur
    ),
    agg_cur AS (
        SELECT pidx,
               SUM(CASE WHEN repetido THEN masa ELSE 0 END) AS repetidos,
               SUM(CASE WHEN NOT repetido THEN masa ELSE 0 END) AS nuevos
        FROM clasif GROUP BY pidx
    ),
    -- salientes: presentes en t-1, ausentes en t; se atribuyen al periodo t (=pidx+1)
    sal AS (
        SELECT prev.pidx + 1 AS pidx, prev.masa
        FROM idx prev
        WHERE NOT EXISTS (SELECT 1 FROM idx c WHERE c.clave = prev.clave AND c.pidx = prev.pidx + 1)
    ),
    agg_sal AS (SELECT pidx, SUM(masa) AS salientes FROM sal GROUP BY pidx)
    SELECT p.periodo, p.ano, p.semestre,
           COALESCE(a.nuevos, 0)    AS nuevos,
           COALESCE(a.repetidos, 0) AS repetidos,
           COALESCE(s.salientes, 0) AS salientes,
           COALESCE(a.nuevos, 0) + COALESCE(a.repetidos, 0) AS total
    FROM periodos p
    LEFT JOIN agg_cur a USING (pidx)
    LEFT JOIN agg_sal s USING (pidx)
    ORDER BY p.ano, p.semestre
    """
    return con.execute(sql, params).fetchdf()


_DISPATCH = {
    "evolucion": A.fig_evolucion,
    "evolucion_variacion": A.fig_evolucion_variacion,
    "composicion_apilada": A.fig_composicion_apilada,
    "relacion_2metricas": A.fig_relacion,
    "atipicos": A.fig_atipicos,
    "flujo_entidades": A.fig_flujo_entidades,
}


def figura(df: pd.DataFrame, spec: ChartSpec) -> go.Figure:
    """Arma la figura desde un df ya construido (permite cachear la serie aparte)."""
    return _DISPATCH[spec.arquetipo](df, spec)


def render(con: duckdb.DuckDBPyConnection, spec: ChartSpec) -> go.Figure:
    """Reconstruye la figura completa desde el spec: serie + arquetipo."""
    return figura(construir_serie(con, spec), spec)


def construir_kpis(con: duckdb.DuckDBPyConnection, spec: ChartSpec) -> dict:
    """KPIs calculados en SQL (fuente única de verdad §2): N, total, promedio,
    y variación % del último periodo vs el anterior."""
    where, params = _where(spec)
    m = _col(spec.metrica)
    n, total, promedio = con.execute(
        f"SELECT COUNT(*), SUM({m}), AVG({m}) FROM v_hechos WHERE {where}", params
    ).fetchone()

    serie = con.execute(
        f"SELECT {_AGG_SQL[spec.agregacion]}({m}) FROM v_hechos WHERE {where} "
        f"GROUP BY periodo, ano, semestre ORDER BY ano, semestre", params
    ).fetchall()
    variacion = None
    if len(serie) >= 2 and serie[-2][0]:
        variacion = (serie[-1][0] - serie[-2][0]) / serie[-2][0] * 100

    return {"n": n, "total": total, "promedio": promedio, "variacion_pct": variacion}

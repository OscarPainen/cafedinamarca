"""
semantic/catalog.py — descubre dimensiones y métricas disponibles por origen.
La UI (F3) usa esto para poblar selectores dinámicamente; nunca hardcodea columnas.
"""

import duckdb

DIMENSIONES = ["sigla", "rut", "facultad", "carrera", "ccosto", "sub_ccosto",
               "nivel_academico", "unidad", "departamento", "categoria"]
METRICAS = ["horas", "valor", "inscritos"]  # medidas del esquema canónico

# columnas del whitelist -> seguras para interpolar en SQL (no vienen del usuario)


def dims_disponibles(con: duckdb.DuckDBPyConnection, origen: str) -> list[str]:
    """Dimensiones con al menos un valor real (no NULL, no '(sin ...)') para el origen."""
    out = []
    for d in DIMENSIONES:
        # rut es numérico: el filtro '(sin ...)' solo aplica a dimensiones de texto
        guard = "" if d == "rut" else f" AND {d} NOT LIKE '(sin %'"
        n = con.execute(
            f"SELECT COUNT(*) FROM v_hechos WHERE origen = ? AND {d} IS NOT NULL{guard}",
            [origen],
        ).fetchone()[0]
        if n > 0:
            out.append(d)
    return out


def metricas_disponibles(con: duckdb.DuckDBPyConnection, origen: str) -> list[str]:
    """Métricas con al menos un valor no nulo para el origen."""
    out = []
    for m in METRICAS:
        n = con.execute(
            f"SELECT COUNT(*) FROM v_hechos WHERE origen = ? AND {m} IS NOT NULL",
            [origen],
        ).fetchone()[0]
        if n > 0:
            out.append(m)
    return out

"""
semantic/build.py — construye la capa semántica.

Flujo:
    pipeline.py (tablas crudas)  ->  views.sql (vistas canónicas)  ->  dashboard.duckdb

Ejecuta:  python -m semantic.build
Idempotente: recarga crudos (CREATE OR REPLACE) y recrea vistas.
"""

import sys
from pathlib import Path

import duckdb

ROOT = Path(__file__).parent.parent
DB_PATH = ROOT / "dashboard.duckdb"
VIEWS_SQL = Path(__file__).parent / "views.sql"


def get_connection(read_only: bool = True) -> duckdb.DuckDBPyConnection:
    """Conexión única para el resto de la app (charts/, app/)."""
    return duckdb.connect(str(DB_PATH), read_only=read_only)


def build() -> None:
    # 1. tablas crudas (reutiliza el loader ya probado)
    sys.path.insert(0, str(ROOT))
    import pipeline
    pipeline.main()

    # 2. vistas canónicas
    con = duckdb.connect(str(DB_PATH))
    con.execute(VIEWS_SQL.read_text(encoding="utf-8"))

    vistas = ["v_sigla_dim", "v_pma", "v_honorarios", "v_planta", "v_planta_anual", "v_hechos"]
    print("\nVistas creadas:")
    for v in vistas:
        n = con.execute(f"SELECT COUNT(*) FROM {v}").fetchone()[0]
        print(f"  {v:16s} {n:>7,} filas")
    con.close()
    print(f"\nCapa semantica lista en {DB_PATH.name}")


if __name__ == "__main__":
    build()

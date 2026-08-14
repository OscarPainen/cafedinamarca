"""
formatting.py — formato numérico es-CL centralizado. Sin notación científica.
Miles con '.', decimales con ','. Montos con '$'.
"""

import math


def _es_nulo(x) -> bool:
    return x is None or (isinstance(x, float) and math.isnan(x))


def miles(x, decimales: int = 0) -> str:
    """1234567.8 -> '1.234.568' (es-CL)."""
    if _es_nulo(x):
        return "—"
    s = f"{x:,.{decimales}f}"                 # '1,234,567.8' (formato en-US)
    return s.replace(",", "§").replace(".", ",").replace("§", ".")


def money(x, decimales: int = 0) -> str:
    if _es_nulo(x):
        return "—"
    return "$" + miles(x, decimales)


def pct(x, decimales: int = 1) -> str:
    if _es_nulo(x):
        return "—"
    return f"{x:+.{decimales}f}%".replace(".", ",")


# Métricas monetarias -> prefijo '$' en ejes/etiquetas de Plotly.
MONETARIAS = {"valor"}


def prefijo(metrica: str) -> str:
    return "$" if metrica in MONETARIAS else ""

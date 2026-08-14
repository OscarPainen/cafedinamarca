"""
metricas.py — catálogo declarativo de métricas por origen (§A del addendum).

Fuente única de definición de métricas: id, label, columna semántica, unidad y
formato. La UI puebla los selectores SOLO desde aquí (activa=True). El formato
es-CL sale de la unidad (vía formatting.py); nada se formatea a mano en gráficos.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

from formatting import miles, money, pct

Unidad = Literal["horas", "clp", "conteo", "ratio"]


@dataclass(frozen=True)
class Metrica:
    id: str
    label: str
    columna: str                    # columna en v_hechos
    unidad: Unidad
    formato: str = "{:,.0f}"        # referencia; el formateo real usa la unidad (es-CL)
    agg_default: Literal["sum", "mean", "count", "first"] = "sum"
    activa: bool = True


# id == columna (compatible con el motor); el label cambia según el origen.
CATALOGO: dict[str, list[Metrica]] = {
    "pma": [
        Metrica("horas", "Horas programadas", "horas", "horas"),
    ],
    "honorarios": [
        Metrica("valor", "Monto pagado", "valor", "clp", "${:,.0f}"),
        Metrica("horas", "Horas contratadas", "horas", "horas"),
        Metrica("inscritos", "Estudiantes inscritos", "inscritos", "conteo"),
    ],
    "planta": [
        Metrica("horas", "Horas docencia directa", "horas", "horas"),
        Metrica("inscritos", "Estudiantes inscritos", "inscritos", "conteo"),
    ],
}

ORIGENES: list[str] = list(CATALOGO)


def metricas_de(origen: str) -> list[Metrica]:
    """Métricas activas del origen (para poblar selectores)."""
    return [m for m in CATALOGO.get(origen, []) if m.activa]


def get(origen: str, mid: str | None) -> Metrica | None:
    return next((m for m in CATALOGO.get(origen, []) if m.id == mid), None)


def por_columna(origen: str, columna: str) -> Metrica | None:
    return next((m for m in CATALOGO.get(origen, []) if m.columna == columna), None)


def formatea(m: Metrica, x) -> str:
    """Formato es-CL según la unidad de la métrica."""
    if m.unidad == "clp":
        return money(x)
    if m.unidad == "ratio":
        return pct(x)
    return miles(x)


if __name__ == "__main__":  # self-check (ponytail)
    assert get("honorarios", "valor").unidad == "clp"
    assert formatea(get("honorarios", "valor"), 1234567) == "$1.234.567"
    assert formatea(get("pma", "horas"), 1234.6) == "1.235"
    assert por_columna("planta", "inscritos").id == "inscritos"
    print("metricas OK")

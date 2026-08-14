"""
layout.py — modelo Panel -> Tab -> grilla (§C del addendum).

Cada Panel es autónomo (su propio origen, arquetipo, métricas). El dashboard por
defecto mezcla orígenes (pma / honorarios / planta) para demostrar paneles
heterogéneos lado a lado. Editable sin tocar componentes ni motor.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Literal

from charts.spec import ChartSpec


@dataclass
class Panel:
    id: str
    titulo: str
    spec: ChartSpec
    ancho: Literal["full", "half", "third"] = "half"


@dataclass
class Tab:
    nombre: str
    icono: str                       # nombre Material Symbols (§G), no emoji
    paneles: list[Panel] = field(default_factory=list)
    columnas: int = 2
    kpis: list[str] = field(default_factory=list)   # ids de kpis.KPIS (B1: no derivados de paneles)


def _spec(arquetipo, origen, metricas_ids, **kw) -> ChartSpec:
    return ChartSpec(arquetipo=arquetipo, origen=origen,
                     metrica=metricas_ids[0], metricas=metricas_ids, **kw)


DASHBOARD: list[Tab] = [
    Tab("Resumen", "dashboard", columnas=2,
        kpis=["horas_prog", "monto_pagado", "valor_hora_real", "delta_monto"], paneles=[
        Panel("pma_horas", "PMA · horas programadas",
              _spec("evolucion", "pma", ["horas"]), "half"),
        Panel("hon_valor", "Honorarios · monto pagado",
              _spec("evolucion_variacion", "honorarios", ["valor"]), "half"),
        Panel("hon_valor_horas", "Honorarios · monto vs horas",
              _spec("evolucion", "honorarios", ["valor", "horas"]), "half"),
        Panel("planta_apilada", "Planta · horas por facultad",
              _spec("composicion_apilada", "planta", ["horas"],
                    dimension_serie="facultad"), "half"),
    ]),
    Tab("Rotación", "swap_horiz", columnas=1,
        kpis=["monto_pagado", "valor_hora_real"], paneles=[
        Panel("pma_flujo", "PMA · flujo de cursos entre semestres",
              _spec("flujo_entidades", "pma", ["horas"], clave="sigla"), "full"),
        Panel("hon_atipicos", "Honorarios · pagos atípicos por sigla",
              _spec("atipicos", "honorarios", ["valor"],
                    agregacion="mean", dimension_serie="sigla",
                    referencia="iqr", referencia_param=1.5), "full"),
    ]),
]

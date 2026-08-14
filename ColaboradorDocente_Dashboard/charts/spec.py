"""
charts/spec.py — especificación declarativa y serializable de un gráfico.
Toda figura se reconstruye desde un ChartSpec (trazabilidad §2).
"""

from __future__ import annotations

import json
from dataclasses import asdict, dataclass, field
from typing import Literal

Arquetipo = Literal["evolucion", "evolucion_variacion",
                    "composicion_apilada", "relacion_2metricas", "atipicos",
                    "flujo_entidades"]
Origen = Literal["pma", "honorarios", "planta"]
Agregacion = Literal["sum", "mean", "count", "first"]


@dataclass
class ChartSpec:
    arquetipo: Arquetipo
    origen: Origen                                  # tabla de hechos (v_hechos.origen)
    metrica: str                                    # medida: 'horas' | 'valor' | 'inscritos'
    metricas: list[str] = field(default_factory=list)  # multi-métrica (ids del catálogo); §B
    agregacion: Agregacion = "sum"
    dimension_serie: str | None = None              # descomposición (apiladas / entidad atípicos)
    metrica_2: str | None = None                    # solo arquetipo relacion_2metricas
    filtros: dict[str, list[str]] = field(default_factory=dict)   # {col: [valores]}
    eje_temporal: str = "periodo"
    # solo arquetipo "composicion_apilada":
    modo_apilado: Literal["absoluto", "porcentual"] = "absoluto"
    top_n: int | None = None                        # None = todas las categorías (§3.1)
    # solo arquetipo "atipicos":
    referencia: Literal["valor_fijo", "iqr", "zscore"] = "iqr"
    referencia_param: float | None = None           # valor fijo, k de IQR, o umbral z
    # solo arquetipo "flujo_entidades":
    clave: str | list[str] = "sigla"                # entidad rastreada entre periodos
    medida_flujo: Literal["conteo", "suma"] = "conteo"
    metrica_masa: str | None = None                 # columna a sumar si medida_flujo="suma"
    semantica_nuevo: Literal["periodo_adyacente", "primera_aparicion"] = "periodo_adyacente"
    mostrar_total: bool = True
    mostrar_tasas: bool = False                      # retención / rotación

    def to_json(self) -> str:
        return json.dumps(asdict(self), ensure_ascii=False)

    @classmethod
    def from_json(cls, s: str) -> "ChartSpec":
        return cls(**json.loads(s))

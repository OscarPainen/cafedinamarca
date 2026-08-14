"""
charts/render.py — orquestación de presentación (Fase 3, §B).

Traduce un ChartSpec multi-métrica a una o varias figuras, aplicando las reglas
de unidad SIN modificar el motor (Fase 2): reutiliza construir_serie + figura.

Reglas por unidad (evolucion / relacion_2metricas):
  - misma unidad            -> series superpuestas en un eje
  - 2 métricas, distinta u. -> doble eje (relacion_2metricas)
  - >2 con unidades mixtas  -> small-multiples (una mini-figura por métrica)
"""

from __future__ import annotations

from dataclasses import replace

import plotly.graph_objects as go

import metricas
import theme
from charts.engine import construir_serie, figura
from charts.spec import ChartSpec

_MULTI = ("evolucion", "relacion_2metricas")


def _metricas_spec(spec: ChartSpec) -> list:
    out = [metricas.get(spec.origen, i) for i in (spec.metricas or [])]
    out = [m for m in out if m]
    if not out:
        m = metricas.por_columna(spec.origen, spec.metrica)
        out = [m] if m else metricas.metricas_de(spec.origen)[:1]
    return out


def _single(spec: ChartSpec, m) -> ChartSpec:
    arq = "evolucion" if spec.arquetipo == "relacion_2metricas" else spec.arquetipo
    return replace(spec, arquetipo=arq, metrica=m.columna)


def figuras_panel(con, spec: ChartSpec) -> list[go.Figure]:
    """Una o varias figuras según arquetipo y nº/unidad de métricas."""
    mets = _metricas_spec(spec)
    if spec.arquetipo == "composicion_apilada":
        return [_apilada(con, spec, mets[0])]
    if spec.arquetipo not in _MULTI or len(mets) <= 1:
        s = _single(spec, mets[0])
        return [figura(construir_serie(con, s), s)]

    unidades = {m.unidad for m in mets}
    if len(mets) == 2 and len(unidades) == 2:          # doble eje
        s = replace(spec, arquetipo="relacion_2metricas",
                    metrica=mets[0].columna, metrica_2=mets[1].columna)
        return [figura(construir_serie(con, s), s)]
    if len(unidades) == 1:                              # superpuesto en un eje
        return [_overlay(con, spec, mets)]
    return [_mini(con, spec, m) for m in mets]          # small-multiples


def _apilada(con, spec: ChartSpec, m) -> go.Figure:
    """Apilada: top_n=None => todas las facultades; opt-in colapsa la cola en
    'Otros' (última, gris, con conteo en el nombre). modo_apilado='porcentual'
    => composición relativa. Leyenda fuera del área si hay muchas series (§3.4, §4.3)."""
    s = replace(spec, metrica=m.columna)
    d = construir_serie(con, s)
    n_colapsadas = 0
    if spec.top_n:
        n_colapsadas = max(0, d["serie"].nunique() - spec.top_n)
        d = theme.colapsar_otros(d, "serie", m.columna, top_n=spec.top_n)
    fig = figura(d, s)

    cmap = theme.color_categorico([t.name for t in fig.data])
    for t in fig.data:                        # 'Otros' -> gris neutro; resto, paleta
        t.marker.color = cmap.get(t.name)
    # 'Otros' siempre al final del apilado, con el nº de categorías que agrupa.
    fig.data = tuple(sorted(fig.data, key=lambda t: t.name == "Otros"))
    for t in fig.data:
        if t.name == "Otros" and n_colapsadas:
            t.name = f"Otros ({n_colapsadas})"

    if spec.modo_apilado == "porcentual":
        fig.update_layout(barnorm="percent")
        fig.update_yaxes(ticksuffix="%", title_text="% del total")
    if len(fig.data) > 8:                      # leyenda vertical a la derecha, no invade el plot
        fig.update_layout(legend=dict(orientation="v", x=1.02, y=1, xanchor="left"),
                          margin=dict(r=180))
    return fig


def _overlay(con, spec: ChartSpec, mets) -> go.Figure:
    fig = go.Figure()
    orden: list[str] = []
    for m in mets:
        s = replace(spec, arquetipo="evolucion", metrica=m.columna)
        d = construir_serie(con, s)
        if not orden:
            orden = d["periodo"].tolist()
        fig.add_bar(x=d["periodo"], y=d[m.columna], name=m.label)
    theme.bandas_ano(fig, orden)
    fig.update_layout(barmode="group", xaxis_title="periodo",
                      title=f"{' · '.join(m.label for m in mets)} · {spec.origen}")
    return fig


def _mini(con, spec: ChartSpec, m) -> go.Figure:
    s = replace(spec, arquetipo="evolucion", metrica=m.columna)
    f = figura(construir_serie(con, s), s)
    f.update_layout(title=m.label, height=280)
    return f


def serie_panel(con, spec: ChartSpec):
    """DataFrame representativo del panel (para la tabla/descarga)."""
    mets = _metricas_spec(spec)
    s = _single(spec, mets[0]) if mets else spec
    return construir_serie(con, s)

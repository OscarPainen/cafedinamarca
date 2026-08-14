"""
charts/archetypes.py — los 5 arquetipos. Funciones puras: (df, spec) -> go.Figure.
Sin dependencias de Streamlit ni de la BD. La estética fina (template, bandas de
año, formato es-CL) se aplica centralizadamente en Fase 4.
"""

from __future__ import annotations

import numpy as np
import pandas as pd
import plotly.graph_objects as go

import theme  # registra el template Plotly al importar
from charts.spec import ChartSpec
from formatting import miles, prefijo


def _orden_periodos(df: pd.DataFrame) -> list[str]:
    """Periodos únicos en orden temporal (df ya viene ORDER BY ano, semestre)."""
    return df.drop_duplicates("periodo")["periodo"].tolist()


# 1 — Evolución temporal: barra por periodo + línea de tendencia (OLS grado 1).
def fig_evolucion(df: pd.DataFrame, spec: ChartSpec) -> go.Figure:
    y = spec.metrica
    pref = prefijo(y)
    fig = go.Figure()
    fig.add_bar(x=df["periodo"], y=df[y], name=y,
                texttemplate=f"{pref}%{{y:,.0f}}", textposition="outside")
    if len(df) >= 2:
        x = np.arange(len(df))
        a, b = np.polyfit(x, df[y].astype(float), 1)
        fig.add_scatter(x=df["periodo"], y=a * x + b, mode="lines",
                        name="tendencia", line=dict(dash="dash", color=theme.NEUTROS[2]))
    theme.bandas_ano(fig, df["periodo"].tolist())
    fig.update_layout(title=f"{y} por periodo · {spec.origen}", xaxis_title="periodo")
    fig.update_yaxes(title_text=y, tickprefix=pref)
    return fig


# 2 — Evolución con variación: barra magnitud (eje izq) + Δ% vs periodo anterior (eje der).
def fig_evolucion_variacion(df: pd.DataFrame, spec: ChartSpec) -> go.Figure:
    y = spec.metrica
    pref = prefijo(y)
    d = df.copy()
    d["delta_pct"] = d[y].pct_change() * 100
    fig = go.Figure()
    fig.add_bar(x=d["periodo"], y=d[y], name=y, yaxis="y",
                texttemplate=f"{pref}%{{y:,.0f}}", textposition="outside")
    fig.add_scatter(x=d["periodo"], y=d["delta_pct"], name="Δ%", yaxis="y2",
                    mode="lines+markers", line=dict(color=theme.NEUTROS[2]),
                    hovertemplate="%{y:.1f}%<extra>Δ%</extra>")
    theme.bandas_ano(fig, d["periodo"].tolist())
    fig.update_layout(
        title=f"{y} y variación intersemestral · {spec.origen}",
        xaxis_title="periodo",
        yaxis=dict(title=y, tickprefix=pref),
        yaxis2=dict(title="Δ%", overlaying="y", side="right", showgrid=False, ticksuffix="%"),
    )
    return fig


# 3 — Composición apilada por una dimensión de descomposición.
def fig_composicion_apilada(df: pd.DataFrame, spec: ChartSpec) -> go.Figure:
    y = spec.metrica
    orden = _orden_periodos(df)
    piv = (df.pivot_table(index="periodo", columns="serie", values=y,
                          aggfunc="sum", fill_value=0).reindex(orden))
    fig = go.Figure()
    for serie in piv.columns:
        fig.add_bar(x=piv.index, y=piv[serie], name=str(serie))
    theme.bandas_ano(fig, list(piv.index))
    fig.update_layout(barmode="stack",
                      title=f"{y} por {spec.dimension_serie} (apilado) · {spec.origen}",
                      xaxis_title="periodo")
    fig.update_yaxes(title_text=y, tickprefix=prefijo(y))
    return fig


# 4 — Relación entre dos métricas de distinta unidad: doble eje.
def fig_relacion(df: pd.DataFrame, spec: ChartSpec) -> go.Figure:
    m1, m2 = spec.metrica, spec.metrica_2
    fig = go.Figure()
    fig.add_bar(x=df["periodo"], y=df[m1], name=m1, yaxis="y")
    fig.add_scatter(x=df["periodo"], y=df[m2], name=m2, yaxis="y2",
                    mode="lines+markers", line=dict(color=theme.NEUTROS[2]))
    theme.bandas_ano(fig, df["periodo"].tolist())
    fig.update_layout(
        title=f"{m1} vs {m2} · {spec.origen}",
        xaxis_title="periodo",
        yaxis=dict(title=m1, tickprefix=prefijo(m1)),
        yaxis2=dict(title=m2, overlaying="y", side="right", showgrid=False, tickprefix=prefijo(m2)),
    )
    return fig


# 5 — Detección de atípicos vs referencia configurable (valor fijo / IQR / z-score).
def fig_atipicos(df: pd.DataFrame, spec: ChartSpec) -> go.Figure:
    y = spec.metrica
    s = df[y].astype(float)
    ref, p = spec.referencia, spec.referencia_param

    if ref == "valor_fijo":
        centro = float(p)
        low = high = centro
        tol = max(1.0, abs(centro) * 1e-9)
        atip = (s - centro).abs() > tol
    elif ref == "iqr":
        k = p if p is not None else 1.5
        q1, q3 = s.quantile(0.25), s.quantile(0.75)
        iqr = q3 - q1
        centro = s.median()
        low, high = centro - k * iqr, centro + k * iqr
        atip = (s < low) | (s > high)
    elif ref == "zscore":
        u = p if p is not None else 3.0
        mu, sd = s.mean(), s.std(ddof=0)
        centro = mu
        low, high = mu - u * sd, mu + u * sd
        atip = ((s - mu).abs() / (sd or 1)) > u
    else:
        raise ValueError(f"referencia desconocida: {ref!r}")

    d = df.assign(_atip=atip.values)
    fig = go.Figure()
    normal = d[~d["_atip"]]
    anomalo = d[d["_atip"]]
    fig.add_scatter(x=normal["entidad"], y=normal[y], mode="markers",
                    name="normal", marker=dict(size=6, color=theme.NEUTROS[1]))
    fig.add_scatter(x=anomalo["entidad"], y=anomalo[y], mode="markers",
                    name="atípico", marker=dict(size=10, symbol="x", color=theme.ACENTO))
    fig.add_hline(y=centro, line_dash="solid", line_color=theme.NEUTROS[2],
                  annotation_text="referencia")
    if low != high:
        fig.add_hline(y=low, line_dash="dot", line_color=theme.NEUTROS[1])
        fig.add_hline(y=high, line_dash="dot", line_color=theme.NEUTROS[1])
    fig.update_layout(
        title=f"Atípicos de {y} por {spec.dimension_serie} · ref={ref} "
              f"({int(atip.sum())} de {len(d)}) · {spec.origen}",
        xaxis_title=spec.dimension_serie,
        xaxis=dict(showticklabels=len(d) <= 40),  # oculta etiquetas si hay muchas
    )
    fig.update_yaxes(title_text=y, tickprefix=prefijo(y))
    return fig


# 6 — Flujo de entidades entre periodos: barras agrupadas nuevos/repetidos/salientes
# + línea de Total; tasas de retención/rotación/crecimiento en el hover.
def fig_flujo_entidades(df: pd.DataFrame, spec: ChartSpec) -> go.Figure:
    d = df.copy()
    pref = prefijo(spec.metrica_masa) if spec.medida_flujo == "suma" else ""
    base_prev = d["total"].shift(1)  # |S_{t-1}|
    d["retencion"] = d["repetidos"] / base_prev
    d["rotacion"] = d["salientes"] / base_prev
    d["crecimiento"] = (d["total"] - base_prev) / base_prev

    fig = go.Figure()
    # acento del tema para lo estable (repetidos); neutros diferenciados para entrada/salida
    for nombre, col, color in (("Nuevos", "nuevos", theme.NEUTROS[0]),
                               ("Repetidos", "repetidos", theme.ACENTO),
                               ("Salientes", "salientes", theme.NEUTROS[2])):
        fig.add_bar(x=d["periodo"], y=d[col], name=nombre, marker_color=color,
                    texttemplate=f"{pref}%{{y:,.0f}}", textposition="inside")
    if spec.mostrar_total:
        fig.add_scatter(
            x=d["periodo"], y=d["total"], name="Total", mode="lines+markers+text",
            line=dict(dash="dash", color=theme.NEUTROS[4]),
            text=[f"{pref}{miles(v)}" for v in d["total"]], textposition="top center",
            customdata=np.column_stack([d["retencion"], d["rotacion"], d["crecimiento"]]),
            hovertemplate=("Total %{y:,.0f}<br>Retención %{customdata[0]:.0%}"
                           "<br>Rotación %{customdata[1]:.0%}"
                           "<br>Crec. neto %{customdata[2]:+.0%}<extra></extra>"))
    theme.bandas_ano(fig, d["periodo"].tolist())
    clave = spec.clave if isinstance(spec.clave, str) else "+".join(spec.clave)
    unidad = f"Σ {spec.metrica_masa}" if spec.medida_flujo == "suma" else "conteo"
    fig.update_layout(barmode="group",
                      title=f"Flujo de {clave} entre periodos ({unidad}) · {spec.origen}",
                      xaxis_title="periodo")
    fig.update_yaxes(title_text=unidad, tickprefix=pref)
    return fig

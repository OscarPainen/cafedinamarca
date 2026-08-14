"""
components.py — componentes reutilizables de la UI (Fase 3, §C/§D).

kpi_card: número grande + hasta dos deltas (vs periodo / vs año) coloreados solo
por signo (tokens positive/negative). panel_card: tarjeta autónoma con header
(ícono+título), popover de ajustes por panel, figura(s) y tabla colapsable.
Ambos consumen tokens de tema (var(--...)); no hardcodean color.
"""

from __future__ import annotations

from dataclasses import replace

import streamlit as st

import metricas
import theme
from charts.render import figuras_panel, serie_panel
from charts.spec import ChartSpec
from semantic.catalog import dims_disponibles

# Etiquetas de arquetipo (UI). ícono via theme.ICONOS.
ARQUETIPOS = {
    "evolucion": "Evolución temporal",
    "evolucion_variacion": "Evolución + variación Δ%",
    "composicion_apilada": "Composición apilada",
    "relacion_2metricas": "Relación 2 métricas",
    "atipicos": "Detección de atípicos",
    "flujo_entidades": "Flujo de entidades (rotación)",
}
AGREGACIONES = ["sum", "mean", "count", "first"]
PESO = {"full": 1.0, "half": 0.5, "third": 1 / 3}
# B4.4: modebar solo al hover, sin herramientas que compiten con el header.
_MODEBAR = {"displayModeBar": "hover",
            "modeBarButtonsToRemove": ["lasso2d", "select2d", "autoScale2d"]}


def _cobertura(fig) -> None:
    """Indicador visible bajo el apilado: nº categorías y % del total en top-N (§3.3)."""
    import numpy as np
    sumas = {str(t.name): float(np.nansum(t.y)) for t in fig.data}
    total = sum(sumas.values()) or 1
    otros = next((v for k, v in sumas.items() if k.startswith("Otros")), 0.0)
    txt = f"{len(fig.data)} categorías mostradas"
    if otros:
        txt += f" · {100 * (total - otros) / total:.0f}% del total en top-N (resto en «Otros»)"
    st.caption(f"{theme.icono('composicion_apilada')} {txt}")


def kpi_card(col, label: str, valor: str, delta_periodo=None, delta_año=None,
             icono=None, hover=None, color_valor=None, heterogeneo=False):
    """Tarjeta KPI: valor grande (coloreable por signo), label muted, hasta dos
    deltas coloreados solo por signo. `hover` documenta fórmula/población en el
    valor; `heterogeneo` añade un ícono de advertencia al label."""
    with col.container(border=True):
        top = f"{theme.icono(icono)} " if icono else ""
        warn = f" {theme.icono('atipicos')}" if heterogeneo else ""  # warning outline
        st.markdown(f"{top}:gray[{label}]{warn}")
        vcolor = {"pos": "var(--positive)", "neg": "var(--negative)"}.get(color_valor, "var(--text)")
        title = (hover or "").replace('"', "'")
        st.markdown(
            f"<div title=\"{title}\" style='font-size:1.9rem;font-weight:600;"
            f"color:{vcolor};line-height:1.1'>{valor}</div>", unsafe_allow_html=True)
        chips = []
        for etq, dv in (("vs per.", delta_periodo), ("vs año", delta_año)):
            if dv is None:
                continue
            color = "var(--positive)" if dv >= 0 else "var(--negative)"
            flecha = "▲" if dv >= 0 else "▼"  # ▲/▼ (glifo, no emoji)
            chips.append(f"<span style='color:{color};font-size:.8rem'>{flecha} "
                         f"{dv:+.1f}%</span> <span style='color:var(--text-muted);"
                         f"font-size:.72rem'>{etq}</span>")
        if chips:
            st.markdown("&nbsp;&nbsp;".join(chips), unsafe_allow_html=True)


def _valores(con, origen: str, col: str) -> list[str]:
    """Valores distintos de una dimensión (col viene del whitelist dims_disponibles)."""
    q = con.execute(
        f"SELECT DISTINCT {col} v FROM v_hechos WHERE origen=? AND {col} IS NOT NULL ORDER BY 1",
        [origen]).fetchall()
    return [str(r[0]) for r in q]


def _controles(con, panel, key: str) -> ChartSpec:
    """Selectores del panel (dentro del popover). Estado persistido por key."""
    d = panel.spec
    origen = st.selectbox("Origen", metricas.ORIGENES,
                          index=metricas.ORIGENES.index(d.origen), key=f"{key}_o")
    arq = st.selectbox("Arquetipo", list(ARQUETIPOS),
                       index=list(ARQUETIPOS).index(d.arquetipo),
                       format_func=ARQUETIPOS.get, key=f"{key}_a")

    # Métricas: SIEMPRE desde el catálogo del origen; sin texto libre; reactivo (B2).
    cat = metricas.metricas_de(origen)
    ids = [m.id for m in cat]
    etiqueta = {m.id: m.label for m in cat}
    ayuda = " · ".join(f"{m.label} ({m.unidad})" for m in cat)
    mkey, okey = f"panel_{key}_metricas", f"panel_{key}_origen"
    if st.session_state.get(okey) != origen:          # cambió el origen -> reset a default
        st.session_state[okey] = origen
        st.session_state[mkey] = [i for i in (d.metricas or []) if i in ids] or ids[:1]
    else:                                             # sanea estado huérfano contra options
        st.session_state[mkey] = [i for i in st.session_state.get(mkey, ids[:1]) if i in ids] or ids[:1]
    sel = st.multiselect("Métricas", ids, format_func=etiqueta.get, key=mkey, help=ayuda)
    agg = st.selectbox("Agregación", AGREGACIONES, key=f"{key}_g")

    dims = dims_disponibles(con, origen)
    dim, clave = d.dimension_serie, d.clave
    modo_apilado, top_n = d.modo_apilado, d.top_n
    if arq in ("composicion_apilada", "atipicos"):
        opts = dims + (["origen"] if arq == "composicion_apilada" else [])
        dim = st.selectbox("Dimensión", opts, key=f"{key}_d")
    if arq == "composicion_apilada":
        modo_apilado = st.radio("Modo apilado", ["absoluto", "porcentual"],
                                horizontal=True, key=f"{key}_ma")
        tn = st.number_input("Mostrar top N · 0 = todas", min_value=0, value=0,
                             step=1, key=f"{key}_tn")
        top_n = int(tn) or None
    if arq == "flujo_entidades":
        claves = [x for x in dims if x in ("sigla", "rut")] or dims
        clave = st.selectbox("Clave", claves, key=f"{key}_k")

    # Filtro por valor (una dimensión) local al panel.
    filtros: dict[str, list[str]] = {}
    dim_f = st.selectbox("Filtrar por", ["(ninguna)"] + dims, key=f"{key}_fd")
    if dim_f != "(ninguna)":
        elegidos = st.multiselect("Valores", _valores(con, origen, dim_f), key=f"{key}_fv")
        if elegidos:
            filtros[dim_f] = elegidos
    if arq == "composicion_apilada" and dim == "origen":
        filtros.setdefault("origen", ["planta", "honorarios"])  # apila planta vs honorarios

    # Título editable del panel (B4.2); vacío -> autogenerado {origen · métricas}.
    titulo = st.text_input("Título del panel", value=panel.titulo, key=f"{key}_t").strip()
    if not titulo:
        etqs = ", ".join(etiqueta.get(i, i) for i in sel) or (cat[0].label if cat else "")
        titulo = f"{origen} · {etqs}"

    metrica0 = (metricas.get(origen, sel[0]) if sel else cat[0]).columna
    spec = ChartSpec(arquetipo=arq, origen=origen, metrica=metrica0, metricas=sel,
                     agregacion=agg, dimension_serie=dim, clave=clave, filtros=filtros,
                     modo_apilado=modo_apilado, top_n=top_n)
    return spec, titulo


def panel_card(con, panel, periodos_sel: list[str] | None = None):
    """Tarjeta autónoma: header + popover de ajustes + figura(s) + tabla."""
    key = panel.id
    with st.container(border=True):
        h = st.columns([0.08, 0.77, 0.15])
        with h[2].popover("", icon=":material/tune:", use_container_width=True):
            spec, titulo = _controles(con, panel, key)
        if periodos_sel:
            spec = replace(spec, filtros={**spec.filtros, "periodo": periodos_sel})
        # Título ÚNICO (B4): ícono + título centrado, con ellipsis + tooltip. Sin título interno.
        h[0].markdown(theme.icono(spec.arquetipo))
        h[1].markdown(
            f"<div title=\"{titulo}\" style='text-align:center;font-weight:600;"
            f"white-space:nowrap;overflow:hidden;text-overflow:ellipsis'>{titulo}</div>",
            unsafe_allow_html=True)

        try:
            figs = figuras_panel(con, spec)
        except Exception as e:  # spec incompleta (p.ej. relación con 1 métrica)
            st.info(f"Ajusta el panel: {e}")
            return
        for f in figs:
            f.update_layout(title=None)          # B4.1: el único título es el de la tarjeta
        if len(figs) == 1:
            st.plotly_chart(figs[0], width="stretch", key=f"{key}_fig", config=_MODEBAR)
        else:
            cols = st.columns(min(len(figs), 3))
            for i, f in enumerate(figs):
                cols[i % len(cols)].plotly_chart(f, width="stretch", key=f"{key}_f{i}", config=_MODEBAR)

        if spec.arquetipo == "composicion_apilada" and figs:
            _cobertura(figs[0])

        with st.expander("Datos"):
            df = serie_panel(con, spec)
            st.dataframe(df, width="stretch")
            st.download_button("CSV", df.to_csv(index=False).encode("utf-8-sig"),
                               file_name=f"{key}.csv", mime="text/csv", key=f"{key}_dl")

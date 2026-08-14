"""
app/main.py — Dashboard multi-panel sobre la capa semántica (Fase 3).

Composición Panel -> Tab -> grilla (layout.py). Cada panel es autónomo, con sus
controles en un popover; el sidebar global solo lleva el rango de periodos y la
recarga. Tema por tokens (theme.py), fijo en 'light'.

Ejecuta:  streamlit run app/main.py
Requiere:  python -m semantic.build
"""

import sys
from pathlib import Path

ROOT = Path(__file__).parent.parent
sys.path.insert(0, str(ROOT))  # permite importar módulos de la raíz y de charts/

import streamlit as st

import theme
from components import PESO, kpi_card, panel_card
from kpis import KPIS, calcular_kpi
from layout import DASHBOARD
from semantic.build import build, get_connection


@st.cache_resource
def conexion():
    return get_connection(read_only=True)


@st.cache_data
def periodos_global() -> list[str]:
    """Periodos distintos de todos los orígenes, en orden temporal."""
    q = conexion().execute(
        "SELECT DISTINCT periodo FROM v_hechos ORDER BY ano, semestre").fetchall()
    return [r[0] for r in q]


def recargar_datos() -> None:
    """Reconstruye la capa semántica desde data_dashboard/ y limpia cachés.
    Cierra la conexión read_only antes (DuckDB no permite escritura concurrente)."""
    conexion().close()
    st.cache_resource.clear()
    st.cache_data.clear()
    build()


def filas(paneles):
    """Agrupa paneles en filas cuya suma de anchos no exceda 1 (grilla responsive)."""
    fila, acc = [], 0.0
    for p in paneles:
        w = PESO[p.ancho]
        if fila and acc + w > 1.0001:
            yield fila
            fila, acc = [], 0.0
        fila.append(p)
        acc += w
    if fila:
        yield fila


# --- UI ---------------------------------------------------------------------
st.set_page_config(page_title="Dashboard Docencia UCT", layout="wide")
theme.usar_tema("light")
st.markdown(theme.css("light"), unsafe_allow_html=True)

if not (ROOT / "dashboard.duckdb").exists():
    st.error("Falta dashboard.duckdb. Corre:  python -m semantic.build")
    st.stop()

con = conexion()

# Sidebar global mínimo: rango de periodos + recarga.
sb = st.sidebar
sb.markdown(f"{theme.icono('evolucion')} ### Docencia UCT")
per = periodos_global()
periodos_sel = per
if len(per) >= 2:
    ini, fin = sb.select_slider("Rango de periodos", options=per, value=(per[0], per[-1]))
    periodos_sel = per[per.index(ini): per.index(fin) + 1]

if sb.button("Recargar datos", icon=":material/refresh:",
             help="Reprocesa los archivos de data_dashboard/"):
    with st.spinner("Reconstruyendo capa semántica..."):
        recargar_datos()
    st.success("Datos recargados.")
    st.rerun()

# Navegación por tabs (íconos de línea, sin emojis).
tabs = st.tabs([f":material/{t.icono}: {t.nombre}" for t in DASHBOARD])
for tab_ui, tabcfg in zip(tabs, DASHBOARD):
    with tab_ui:
        # Fila de KPIs declarativa (B1): desde el catálogo, deduplicada, no derivada de paneles.
        ids = list(dict.fromkeys(tabcfg.kpis))  # dedup preservando orden
        if ids:
            kc = st.columns(len(ids))
            for col, kid in zip(kc, ids):
                d = calcular_kpi(con, KPIS[kid], periodos_sel)
                kpi_card(col, d["label"], d["valor"], delta_periodo=d["dp"], delta_año=d["da"],
                         icono=d["icono"], hover=d["hover"], color_valor=d["color"],
                         heterogeneo=d["heterogeneo"])

        # Grilla de paneles según su ancho.
        for fila in filas(tabcfg.paneles):
            cols = st.columns([PESO[p.ancho] for p in fila])
            for col, p in zip(cols, fila):
                with col:
                    panel_card(con, p, periodos_sel)

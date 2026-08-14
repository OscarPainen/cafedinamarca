"""
app.py — Dashboard interactivo (Streamlit + Plotly) sobre dashboard.duckdb.

Ejecuta:  streamlit run app.py

Antes debes haber corrido:  python pipeline.py
"""

from pathlib import Path

import duckdb
import pandas as pd
import plotly.express as px
import streamlit as st

DB_PATH = Path(__file__).parent / "dashboard.duckdb"

# --- Configuración por tabla ------------------------------------------------
# Para cada tabla defino qué columnas son filtros, cuáles son medidas numéricas
# (para KPIs y gráficos) y por cuáles se puede agrupar. Si agregas una tabla en
# pipeline.py, agrégala también aquí.
TABLAS = {
    "pma": {
        "label": "Programación de cursos (PMA)",
        "filtros": ["ano", "sem", "sigla"],
        "medidas": {"horas_total": "Horas totales"},
        "dimensiones": ["nombre_curso", "sigla", "periodo"],
    },
    "honorarios": {
        "label": "Honorarios (profesores por hora)",
        "filtros": ["ano", "facultad", "carrera", "nivel_academico"],
        "medidas": {
            "valor": "Monto pagado ($)",
            "total_horas": "Horas contratadas",
            "inscritos": "Estudiantes inscritos",
        },
        "dimensiones": ["facultad", "carrera", "nombre_academico", "nivel_academico"],
    },
    "horas_planta": {
        "label": "Horas de planta",
        "filtros": ["ano", "semestre", "facultad", "categoria", "planta"],
        "medidas": {
            "total_horas_docencia_directa": "Horas docencia directa",
            "estudiantes_inscritos_en_curso_seccion": "Estudiantes inscritos",
        },
        "dimensiones": ["facultad", "departamento", "categoria", "nombre"],
    },
}


@st.cache_data
def carga_tabla(tabla: str) -> pd.DataFrame:
    # read_only para poder abrir la BD aunque el pipeline la tenga tomada
    con = duckdb.connect(str(DB_PATH), read_only=True)
    df = con.execute(f"SELECT * FROM {tabla}").fetchdf()
    con.close()
    return df


# --- Interfaz ---------------------------------------------------------------
st.set_page_config(page_title="Dashboard Docencia", layout="wide")
st.title("Dashboard de Docencia")

if not DB_PATH.exists():
    st.error("No existe dashboard.duckdb. Corre primero:  python pipeline.py")
    st.stop()

# 1. Elegir tabla
tabla = st.sidebar.selectbox(
    "Fuente de datos",
    options=list(TABLAS.keys()),
    format_func=lambda t: TABLAS[t]["label"],
)
cfg = TABLAS[tabla]
df = carga_tabla(tabla)

# 2. Filtros (un multiselect por cada columna de filtro que exista)
st.sidebar.header("Filtros")
mask = pd.Series(True, index=df.index)
for col in cfg["filtros"]:
    if col not in df.columns:
        continue
    opciones = sorted(df[col].dropna().unique().tolist())
    if not opciones:
        continue
    elegidas = st.sidebar.multiselect(col, opciones, default=[])
    if elegidas:
        mask &= df[col].isin(elegidas)

dff = df[mask]

# 3. KPIs — total de filas + suma de cada medida
st.subheader(cfg["label"])
medidas = [m for m in cfg["medidas"] if m in dff.columns]
cols = st.columns(len(medidas) + 1)
cols[0].metric("Registros", f"{len(dff):,}")
for i, m in enumerate(medidas, start=1):
    cols[i].metric(cfg["medidas"][m], f"{dff[m].sum():,.0f}")

if dff.empty:
    st.warning("Sin datos para los filtros seleccionados.")
    st.stop()

# 4. Gráfico de barras: medida agrupada por la dimensión elegida
st.markdown("### Comparación por categoría")
c1, c2 = st.columns(2)
dims = [d for d in cfg["dimensiones"] if d in dff.columns]
dim = c1.selectbox("Agrupar por", dims)
medida = c2.selectbox("Medida", medidas, format_func=lambda m: cfg["medidas"][m])

agrupado = (
    dff.groupby(dim, dropna=False)[medida].sum()
    .sort_values(ascending=False).head(20).reset_index()
)
fig = px.bar(agrupado, x=medida, y=dim, orientation="h",
             title=f"{cfg['medidas'][medida]} por {dim} (top 20)")
fig.update_layout(yaxis={"categoryorder": "total ascending"}, height=500)
st.plotly_chart(fig, use_container_width=True)

# 5. Evolución por año (si hay columna 'ano')
if "ano" in dff.columns:
    st.markdown("### Evolución por año")
    serie = dff.groupby("ano")[medida].sum().reset_index()
    fig2 = px.line(serie, x="ano", y=medida, markers=True,
                   title=f"{cfg['medidas'][medida]} por año")
    fig2.update_layout(height=350)
    st.plotly_chart(fig2, use_container_width=True)

# 6. Tabla de detalle + descarga
st.markdown("### Detalle")
st.dataframe(dff, use_container_width=True, height=300)


st.download_button(
    "Descargar CSV filtrado",
    dff.to_csv(index=False).encode("utf-8-sig"),
    file_name=f"{tabla}_filtrado.csv",
    mime="text/csv",
)

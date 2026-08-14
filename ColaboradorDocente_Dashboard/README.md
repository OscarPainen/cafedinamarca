# Dashboard de Docencia UCT

Motor de visualización paramétrico sobre DuckDB + Plotly + Streamlit.
Explora los mismos análisis cambiando dimensión, métrica, agregación y filtro,
sin tocar código.

## Arquitectura

```
data_dashboard/*.csv                      ← archivos fuente (los depositas aquí)
        │  pipeline.py (limpieza)
        ▼
tablas crudas ─ semantic/views.sql ─▶ vistas canónicas (v_hechos, ...)  [DuckDB]
        │  charts/ (ChartSpec → SQL push-down → go.Figure)
        ▼
app/main.py  ← Streamlit: selectores dinámicos, KPIs, figura, descarga CSV
```

Capas separadas (no se mezclan):
- **`semantic/`** — almacén y vistas SQL. Fuente única de verdad de toda métrica.
- **`charts/`** — motor de gráficos. `ChartSpec` declarativo → 5 arquetipos.
- **`app/`** — solo UI. No calcula métricas; las pide a la capa semántica.
- **`theme.py` / `formatting.py`** — estética y formato es-CL centralizados.

## Uso

```bash
# 1. entorno (una vez)
python -m venv .venv
.\.venv\Scripts\Activate.ps1          # Windows PowerShell
pip install -r requirements.txt

# 2. construir la capa semántica (procesa los CSV)
python -m semantic.build

# 3. dashboard
streamlit run app/main.py
```

### Datos nuevos
Deja los CSV actualizados en `data_dashboard/` y pulsa **🔄 Recargar datos** en la
barra lateral (o corre `python -m semantic.build`). Las vistas reflejan los datos
nuevos sin recrear la app.

## Componentes

| Comando | Qué hace |
|---|---|
| `python -m semantic.build` | Recarga crudos + recrea vistas canónicas |
| `python -m semantic.smoke_test` | Valida invariantes de la capa semántica |
| `python examples.py` | Genera los 5 arquetipos de ejemplo en `examples_out/` |
| `streamlit run app/main.py` | Dashboard interactivo |

## Los 5 arquetipos (`charts/spec.py`)

1. `evolucion` — barra por periodo + tendencia.
2. `evolucion_variacion` — magnitud + Δ% intersemestral (doble eje).
3. `composicion_apilada` — barras apiladas por dimensión (incluye `origen`).
4. `relacion_2metricas` — dos métricas de distinta unidad (doble eje).
5. `atipicos` — detección vs referencia: `iqr` (mediana ± k·IQR), `zscore` o `valor_fijo`.

## Notas de modelado (reglas aplicadas en `semantic/views.sql`)

- **PMA** ya viene deduplicado; FACULTAD se **imputa por SIGLA** (facultad modal),
  con trazabilidad (`dim_origen`, `dim_ambigua`). CARRERA no se imputa (ambigua).
- **Honorarios**: *explode* por `semestres_detalle`; `valor` y `total_horas` se
  dividen por Nº de semestres para no inflar el total (Σ por periodo = total real).
- **Planta**: `horas` = presenciales + mixtas + ejercicios; el total anual por RUT
  vive aparte en `v_planta_anual` (no se suma por periodo).
- Periodos ordenados por (año, semestre); nulos etiquetados `(sin X)`.

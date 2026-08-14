"""
examples.py — replica tus 5 gráficos originales con el motor paramétrico.
Genera un HTML por figura en examples_out/ y valida que cada una tenga datos.

Ejecuta:  python examples.py
"""

import sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")

from charts.engine import construir_serie, render
from charts.spec import ChartSpec
from semantic.build import get_connection

OUT = Path(__file__).parent / "examples_out"
OUT.mkdir(exist_ok=True)

# Cada spec reproduce uno de los gráficos originales (§3).
EJEMPLOS = {
    "1_evolucion_pma_horas": ChartSpec(
        arquetipo="evolucion", origen="pma", metrica="horas", agregacion="sum"),

    "2_variacion_honorarios_valor": ChartSpec(
        arquetipo="evolucion_variacion", origen="honorarios", metrica="valor", agregacion="sum"),

    "3_apilada_planta_vs_honorarios": ChartSpec(
        arquetipo="composicion_apilada", origen="honorarios", metrica="horas",
        dimension_serie="origen", filtros={"origen": ["planta", "honorarios"]}),

    "4_relacion_horas_valor": ChartSpec(
        arquetipo="relacion_2metricas", origen="honorarios",
        metrica="horas", metrica_2="valor", agregacion="sum"),

    "5_atipicos_valor_por_sigla": ChartSpec(
        arquetipo="atipicos", origen="honorarios", metrica="valor",
        agregacion="mean", dimension_serie="sigla", referencia="iqr", referencia_param=1.5),

    # Imagen 1: evolución de cursos por semestre (nuevos/repetidos/salientes + total).
    "6_flujo_cursos_por_semestre": ChartSpec(
        arquetipo="flujo_entidades", origen="pma", metrica="horas",
        clave="sigla", medida_flujo="conteo", semantica_nuevo="periodo_adyacente"),
}


def main():
    con = get_connection(read_only=True)
    for nombre, spec in EJEMPLOS.items():
        fig = render(con, spec)
        # auto-check: la figura tiene al menos una traza con datos
        assert fig.data, f"{nombre} sin trazas"
        con_datos = any((t.y is not None and len(t.y) > 0) or
                        (t.x is not None and len(t.x) > 0) for t in fig.data)
        assert con_datos, f"{nombre} salió vacío"
        destino = OUT / f"{nombre}.html"
        fig.write_html(destino)
        # también verifica ida y vuelta del spec (serializable)
        assert ChartSpec.from_json(spec.to_json()) == spec, f"{nombre} spec no round-trip"
        print(f"  [OK] {nombre:34s} -> {destino.name}")

    # Invariante de consistencia (§ arquetipo 6, semántica adyacente):
    #   Repetidos(t) + Salientes(t) == |S_{t-1}| == Total(t-1)   para todo t>0.
    flujo = construir_serie(con, EJEMPLOS["6_flujo_cursos_por_semestre"])
    prev = flujo["total"].shift(1)
    desfase = (flujo["repetidos"] + flujo["salientes"] - prev).abs().fillna(0)
    assert (desfase < 1e-9).all(), f"invariante rep+sal==|S_(t-1)| roto: {desfase.tolist()}"
    print("  [OK] invariante flujo_entidades: repetidos+salientes == |S_(t-1)|")

    con.close()
    print(f"\n6 figuras en {OUT.name}/  (ábrelas en el navegador)")


if __name__ == "__main__":
    main()

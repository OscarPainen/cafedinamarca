"""
kpis.py — catálogo de KPIs declarativo, independiente de los paneles (B1).

Los KPIs NO se infieren de los paneles (eso duplicaba tarjetas): se declaran aquí
y se deduplican por (origen, metrica, agregacion). Tipos:
  - metrica_simple : total de una métrica + Δ% vs periodo y vs año.
  - delta_absoluto : variación en valor absoluto ($) del último tramo, coloreada.
  - ratio_derivado : numerador/denominador (fórmula pagado/horas → $/h).

Homogeneidad de poblaciones (B1.4): si numerador y denominador son de orígenes
distintos, el denominador se restringe por (RUT, periodo) a la población del
numerador. Si el origen del denominador no tiene RUT (p.ej. PMA), la restricción
no es posible → se marca heterogéneo y el hover lo advierte (nunca número mudo).
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

import metricas
from formatting import miles, money

Tipo = Literal["metrica_simple", "delta_absoluto", "ratio_derivado"]


@dataclass(frozen=True)
class KpiSpec:
    id: str
    label: str
    tipo: Tipo
    origen: str | None = None
    metrica: str | None = None                     # id del catálogo de métricas
    agregacion: str = "sum"
    numerador: tuple[str, str] | None = None        # (origen, metrica_id)
    denominador: tuple[str, str] | None = None      # (origen, metrica_id)
    formato: str | None = None
    icono: str = "trending_up"


# Catálogo. La fila de "Resumen" (§1.5) usa 4, sin duplicados.
KPIS: dict[str, KpiSpec] = {
    "horas_prog": KpiSpec("horas_prog", "Horas programadas", "metrica_simple",
                          "pma", "horas", icono="evolucion"),
    "monto_pagado": KpiSpec("monto_pagado", "Monto pagado", "metrica_simple",
                            "honorarios", "valor", icono="evolucion_variacion"),
    "valor_hora_real": KpiSpec("valor_hora_real", "Valor hora realizada ($/h)",
                               "ratio_derivado",
                               numerador=("honorarios", "valor"),
                               denominador=("honorarios", "horas"), icono="relacion_2metricas"),
    "delta_monto": KpiSpec("delta_monto", "Δ monto último tramo", "delta_absoluto",
                           "honorarios", "valor", icono="evolucion_variacion"),
    # Definido pero heterogéneo con estos datos (PMA no tiene RUT): sirve para
    # ejercer el camino de advertencia. NO va en la fila por defecto.
    "valor_hora_prog": KpiSpec("valor_hora_prog", "Valor hora programada ($/h)",
                               "ratio_derivado",
                               numerador=("honorarios", "valor"),
                               denominador=("pma", "horas"), icono="relacion_2metricas"),
}


# --- helpers SQL (col viene del catálogo → no es entrada de usuario) ---------
def _wp(periodos):
    if not periodos:
        return "", []
    return f" AND periodo IN ({','.join('?' * len(periodos))})", list(periodos)


def _serie(con, origen, col, periodos):
    wp, pp = _wp(periodos)
    q = con.execute(
        f"SELECT SUM({col}) FROM v_hechos WHERE origen=?{wp} "
        f"GROUP BY periodo, ano, semestre ORDER BY ano, semestre", [origen, *pp]).fetchall()
    return [r[0] or 0 for r in q]


def _suma(con, origen, col, periodos):
    wp, pp = _wp(periodos)
    return con.execute(f"SELECT SUM({col}) FROM v_hechos WHERE origen=?{wp}",
                       [origen, *pp]).fetchone()[0] or 0


def _tiene_rut(con, origen) -> bool:
    return con.execute("SELECT COUNT(rut) FROM v_hechos WHERE origen=?", [origen]).fetchone()[0] > 0


def _suma_restringido(con, den_o, den_col, num_o, periodos):
    """Σ(den_col) del origen del denominador, restringido a los (RUT,periodo)
    presentes en el origen del numerador (poblaciones homogéneas)."""
    wp, pp = _wp(periodos)
    sql = (f"SELECT SUM(d.{den_col}) FROM v_hechos d WHERE d.origen=?{wp.replace('periodo', 'd.periodo')} "
           f"AND (d.rut, d.periodo) IN (SELECT rut, periodo FROM v_hechos WHERE origen=? AND rut IS NOT NULL)")
    return con.execute(sql, [den_o, *pp, num_o]).fetchone()[0] or 0


def _pct(a, b):
    if not b or a != a or b != b:
        return None
    return (a - b) / b * 100


def calcular_kpi(con, spec: KpiSpec, periodos=None) -> dict:
    """Devuelve dict listo para kpi_card: valor, deltas, color, hover, heterogeneo."""
    if spec.tipo == "ratio_derivado":
        num_o, num_id = spec.numerador
        den_o, den_id = spec.denominador
        num_col = metricas.get(num_o, num_id).columna
        den_col = metricas.get(den_o, den_id).columna
        num = _suma(con, num_o, num_col, periodos)
        heter = False
        if den_o != num_o and _tiene_rut(con, den_o):
            den = _suma_restringido(con, den_o, den_col, num_o, periodos)
        elif den_o != num_o:
            den = _suma(con, den_o, den_col, periodos)
            heter = True
        else:
            den = _suma(con, den_o, den_col, periodos)
        ratio = num / den if den else None
        valor = f"${miles(ratio)} /h" if ratio is not None else "—"
        pobl = (f"restringida por (RUT,periodo) a la población de {num_o}"
                if den_o != num_o and not heter else
                ("misma fuente → homogénea" if den_o == num_o else
                 f"⚠ heterogénea: {den_o} no tiene RUT; denominador NO restringible"))
        hover = (f"{spec.label} = Σ {num_id}({num_o}) / Σ {den_id}({den_o}). "
                 f"Población {pobl}.")
        return dict(id=spec.id, label=spec.label, icono=spec.icono, valor=valor,
                    dp=None, da=None, color=None, hover=hover, heterogeneo=heter)

    m = metricas.get(spec.origen, spec.metrica)
    serie = _serie(con, spec.origen, m.columna, periodos)

    if spec.tipo == "delta_absoluto":
        delta = serie[-1] - serie[-2] if len(serie) >= 2 else 0
        signo = "+" if delta >= 0 else "−"
        cuerpo = money(abs(delta)) if m.unidad == "clp" else miles(abs(delta))
        return dict(id=spec.id, label=spec.label, icono=spec.icono,
                    valor=f"{signo}{cuerpo}", dp=None, da=None,
                    color="pos" if delta >= 0 else "neg",
                    hover=f"{spec.label}: {m.label} del último periodo menos el anterior "
                          f"({spec.origen}).", heterogeneo=False)

    total = float(sum(serie))
    return dict(id=spec.id, label=spec.label, icono=spec.icono,
                valor=metricas.formatea(m, total),
                dp=_pct(serie[-1], serie[-2]) if len(serie) >= 2 else None,
                da=_pct(serie[-1], serie[-3]) if len(serie) >= 3 else None,
                color=None, hover=f"Σ {m.label} en {spec.origen} · rango seleccionado.",
                heterogeneo=False)


if __name__ == "__main__":  # self-check (ponytail)
    from semantic.build import get_connection
    con = get_connection(read_only=True)
    real = calcular_kpi(con, KPIS["valor_hora_real"])
    prog = calcular_kpi(con, KPIS["valor_hora_prog"])
    assert not real["heterogeneo"] and "/h" in real["valor"], real
    assert prog["heterogeneo"] and "⚠" in prog["hover"], prog
    assert calcular_kpi(con, KPIS["delta_monto"])["color"] in ("pos", "neg")
    print("kpis OK:", real["valor"], "| prog(heter):", prog["valor"])
    con.close()

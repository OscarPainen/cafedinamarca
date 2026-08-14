"""
semantic/smoke_test.py — validación de auto-consistencia de la capa semántica.
No compara contra cifras externas: verifica invariantes internas que deben
cumplirse si las reglas §4 se aplicaron bien.

Ejecuta:  python -m semantic.smoke_test
"""

import sys

sys.stdout.reconfigure(encoding="utf-8")  # consola Windows imprime Σ/acentos

from semantic.build import get_connection
from semantic.catalog import dims_disponibles, metricas_disponibles

TOL = 1e-6


def main() -> None:
    con = get_connection(read_only=True)
    fallos = []

    def check(nombre, ok, detalle=""):
        estado = "OK " if ok else "FALLA"
        print(f"  [{estado}] {nombre}  {detalle}")
        if not ok:
            fallos.append(nombre)

    print("### Auto-consistencia capa semántica ###")

    # 1. El explode de honorarios preserva el total (VALOR dividido por n_validos).
    #    Σ v_honorarios.valor == Σ honorarios.valor (solo filas con detalle válido).
    val_exp = con.execute("SELECT COALESCE(SUM(valor),0) FROM v_honorarios").fetchone()[0]
    val_orig = con.execute("""
        SELECT COALESCE(SUM(valor),0) FROM honorarios
        WHERE semestres_detalle IS NOT NULL
          AND len(list_filter(
                list_transform(string_split(semestres_detalle, ','), x -> TRIM(x)),
                x -> x <> '' AND x <> 'FECHAS_INVERTIDAS')) > 0
    """).fetchone()[0]
    check("explode honorarios preserva Σvalor", abs(val_exp - val_orig) < max(1.0, abs(val_orig)*TOL),
          f"exp={val_exp:,.0f} orig={val_orig:,.0f}")

    # 2. v_hechos = suma de las 3 vistas de origen (sin filas perdidas ni duplicadas).
    n_hechos = con.execute("SELECT COUNT(*) FROM v_hechos").fetchone()[0]
    n_partes = con.execute(
        "SELECT (SELECT COUNT(*) FROM v_pma)+(SELECT COUNT(*) FROM v_honorarios)+(SELECT COUNT(*) FROM v_planta)"
    ).fetchone()[0]
    check("v_hechos == v_pma+v_honorarios+v_planta", n_hechos == n_partes, f"{n_hechos} == {n_partes}")

    # 3. periodo siempre con formato AAAA-Sn.
    malos = con.execute(
        r"SELECT COUNT(*) FROM v_hechos WHERE NOT regexp_matches(periodo, '^[0-9]{4}-S[12]$')"
    ).fetchone()[0]
    check("periodo con formato AAAA-Sn", malos == 0, f"{malos} fuera de formato")

    # 4. semestre solo 1 o 2.
    sem_malos = con.execute("SELECT COUNT(*) FROM v_hechos WHERE semestre NOT IN (1,2)").fetchone()[0]
    check("semestre ∈ {1,2}", sem_malos == 0, f"{sem_malos} inválidos")

    # 5. sin horas negativas.
    neg = con.execute("SELECT COUNT(*) FROM v_hechos WHERE horas < 0").fetchone()[0]
    check("horas >= 0", neg == 0, f"{neg} negativas")

    # 6. PMA no aporta valor (solo horas); honorarios es el único con valor.
    pma_val = con.execute("SELECT COUNT(*) FROM v_hechos WHERE origen='pma' AND valor IS NOT NULL").fetchone()[0]
    check("pma sin valor", pma_val == 0)

    # 7. Trazabilidad imputación PMA.
    imp = con.execute("SELECT COUNT(*) FROM v_pma WHERE dim_origen='imputada_sigla'").fetchone()[0]
    amb = con.execute("SELECT COUNT(*) FROM v_pma WHERE dim_ambigua").fetchone()[0]
    sin = con.execute("SELECT COUNT(*) FROM v_pma WHERE dim_origen='sin_dato'").fetchone()[0]
    check("PMA facultad imputada", imp > 0, f"imputadas={imp}  ambiguas={amb}  sin_dato={sin}")

    # 7b. Cuadratura dimensional (§3.3): Σ(m) GROUP BY D ≡ Σ(m) total, sin filas perdidas.
    for D in ("facultad", "carrera", "sigla"):
        for m in ("horas", "valor", "inscritos"):
            tot, grp = con.execute(
                f"SELECT COALESCE(SUM({m}),0), "
                f"(SELECT COALESCE(SUM(s),0) FROM (SELECT SUM({m}) s FROM v_hechos GROUP BY {D})) "
                f"FROM v_hechos").fetchone()
            check(f"cuadratura {m} por {D}", abs(tot - grp) < max(1.0, abs(tot) * TOL),
                  f"total={tot:,.0f} grp={grp:,.0f}")

    # 7c. Reglas de negocio de facultad (§3.3): equivalencia y desagregación aplicadas.
    tec_viejo = con.execute(
        "SELECT COUNT(*) FROM v_hechos WHERE facultad IN "
        "('INSTITUTO TECNOLOGICO UCT','FACULTAD TECNICA','INSTITUTO TECNOLÓGICO UCT')").fetchone()[0]
    check("TEC UCT unificado (sin etiquetas viejas)", tec_viejo == 0, f"{tec_viejo} residuales")
    vra = con.execute("SELECT COUNT(*) FROM v_hechos WHERE facultad='VICERRECTORIA ACADEMICA'").fetchone()[0]
    check("VICERRECTORIA ACADEMICA desagregada", vra == 0, f"{vra} sin desagregar")

    # 8. Catálogo dinámico coherente por origen.
    for o in ("pma", "honorarios", "planta"):
        print(f"  [info] {o:10s} dims={dims_disponibles(con,o)}  metricas={metricas_disponibles(con,o)}")

    con.close()
    print()
    if fallos:
        raise SystemExit(f"SMOKE TEST FALLÓ: {fallos}")
    print("SMOKE TEST OK")


if __name__ == "__main__":
    main()

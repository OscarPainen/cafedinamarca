# Auditoría: qué se puede (y qué no) subir a git

_Generada para revisión manual. No se ejecutó ningún `git add` ni `commit`._

## ⚠️ Antes de nada: la raíz del repo está mal ubicada

`git rev-parse --show-toplevel` apunta a **`Otros Proyectos/`** (la carpeta padre),
no a este proyecto. Ese repo mezcla varios proyectos (CafeDinamarca marcado como
borrado, Curacautin, OCR-Flujometro, skytec…). Si haces `git add` desde ahí,
subes todo eso junto.

**Recomendado:** inicializar un repo propio para este proyecto:
```
cd ColaboradorDocente_Dashboard
git init
git add .
```
Con `git init` aquí, el `.gitignore` de esta carpeta pasa a ser la raíz y todo lo
de abajo aplica limpio.

## 🚫 NO versionar — contiene PII / datos sensibles

| Ruta | Motivo |
|------|--------|
| `data_dashboard/` | Datos **reales**: RUT, nombres completos de académicos, y `VALOR` (remuneraciones individuales). PII bajo Ley 19.628. |
| `dashboard.duckdb` / `*.duckdb` | Se construye desde los datos reales → contiene la misma PII embebida. |
| `.venv/` | Entorno virtual (pesado, específico de la máquina). |
| `__pycache__/`, `*.pyc` | Bytecode regenerable. |
| `examples_out/` | HTML generado por `examples.py`. |
| `.claude/settings.local.json` | Config/permdefault local del entorno. |

Todo lo anterior ya está cubierto por `.gitignore` (verificado con `git check-ignore`).

## ✅ Sí versionar — código y datos seguros

| Ruta | Nota |
|------|------|
| `app/`, `charts/`, `semantic/` | Código fuente (motor, vistas SQL, UI). |
| `app.py`, `pipeline.py`, `formatting.py`, `theme.py`, `examples.py` | Fuente. |
| `make_data_example.py` | Generador de la muestra anonimizada (documenta el scrub). |
| `data_example/` | **Muestra anonimizada** de `data_dashboard/` (ver abajo). |
| `README.md`, `requirements.txt`, `.gitignore` | Metadatos del proyecto. |

## Sobre `data_example/`

No es copia literal de `data_dashboard/` — eso habría filtrado PII real. Es un
**muestreo de 500 filas por archivo con el mismo esquema**, generado por
`make_data_example.py`, con la PII sustituida:

- `RUT` → entero sintético secuencial (`10000001`…), consistente por persona.
- `NOMBRE_ACADEMICO` / `NOMBRE` / `DV` → etiqueta sintética (`Docente <rut>`).
- `VALOR` (honorarios) → monto aleatorio dentro del rango real, rompiendo el dato individual.
- `NRO. PROPUESTA` → renumerado.
- `pma` no tiene datos personales → se muestrea sin scrub.

Verificado: `grep` de RUTs y nombres reales sobre `data_example/` da **0**
coincidencias, y las CSV cargan limpio por `pipeline.py` (8/28/24 columnas).

## Pendiente para ti (decisiones que no tomé)

- Si `data_dashboard/` **ya fue commiteado** en algún repo, borrarlo del índice no
  basta: hay que purgar el historial (`git filter-repo`) porque la PII queda en commits viejos.
- Revisa `README.md` por si menciona rutas o datos internos.

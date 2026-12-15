# Mega Gym — Base del proyecto

Sistema de gestión de rutinas para el gimnasio "Mega Gym" (UTN FRCU - Seminario Integrador).
Backend en **Django + Django REST Framework**, frontend en **React + Vite + Tailwind CSS**
(SPA única, responsive: mobile-first para alumnos, más cómoda en desktop para el profesor).

Cada modelo, endpoint y pantalla está comentado con el RF/CU del informe técnico que cubre,
para que sea fácil auditar contra la matriz de trazabilidad.

---

## 0. Requisitos previos (instalar antes de abrir el proyecto)

Instalá esto en tu máquina, en este orden:

1. **Visual Studio Code** → https://code.visualstudio.com/
2. **Python 3.11 o 3.12** → https://www.python.org/downloads/
   - En Windows, al instalar tildá la opción **"Add python.exe to PATH"**.
3. **Node.js 20 LTS** (incluye npm) → https://nodejs.org/
4. **PostgreSQL 16** → https://www.postgresql.org/download/
   - Durante la instalación te va a pedir una contraseña para el usuario `postgres`. Anotala.
   - Instalá también **pgAdmin** (viene incluido en el instalador) para ver la base gráficamente.
5. **Git** → https://git-scm.com/downloads

Para verificar que todo quedó instalado, abrí una terminal (cmd/PowerShell/terminal) y corré:

```bash
python --version
node --version
npm --version
git --version
```

Todas deberían responder con un número de versión, sin error.

---

## 1. Abrir el proyecto en VS Code

1. Descomprimí este proyecto en una carpeta, por ejemplo `C:\proyectos\mega-gym` o `~/proyectos/mega-gym`.
2. Abrí VS Code → `File > Open Folder...` → seleccioná la carpeta `mega-gym` (la raíz, que
   contiene `backend/` y `frontend/`).
3. VS Code va a sugerir instalar las extensiones recomendadas (Python, Tailwind CSS IntelliSense,
   ESLint, GitLens, etc.) — aceptalas. Si no aparece el aviso, andá a la pestaña de Extensiones
   (`Ctrl+Shift+X`), buscá `@recommended` y aceptá las que faltan.

A partir de acá vas a trabajar con **dos terminales abiertas en simultáneo** dentro de VS Code
(`Ctrl+ñ` o `Terminal > New Terminal`, y el botón de split para tener dos): una para el backend
y otra para el frontend.

---

## 2. Backend (Django) — paso a paso

### 2.1. Crear la base de datos

Abrí pgAdmin (o `psql` desde consola) y creá la base de datos:

```sql
CREATE DATABASE mega_gym;
```

### 2.2. Crear el entorno virtual e instalar dependencias

En la terminal de VS Code, parado en la raíz del proyecto:

```bash
cd backend
python -m venv venv
```

Activar el entorno virtual:

```bash
# Windows (PowerShell)
venv\Scripts\Activate.ps1

# Windows (cmd)
venv\Scripts\activate.bat

# macOS / Linux
source venv/bin/activate
```

Vas a ver `(venv)` al principio de la línea de la terminal cuando esté activo. **Importante:**
tenés que activar el venv cada vez que abras una terminal nueva para trabajar en el backend.

En VS Code, seleccioná ese entorno como intérprete de Python: `Ctrl+Shift+P` →
`Python: Select Interpreter` → elegí el que dice `./backend/venv/...`.

Instalar las librerías:

```bash
pip install -r requirements.txt
```

**Librerías que se instalan y para qué sirve cada una:**

| Librería | Uso |
|---|---|
| `Django` | Framework backend (modelos, ORM, admin, MVC) |
| `djangorestframework` | Construcción de la API REST |
| `djangorestframework-simplejwt` | Autenticación JWT (login alumno/profesor) |
| `django-cors-headers` | Permite que el frontend (otro puerto) consuma la API |
| `psycopg2-binary` | Driver de conexión a PostgreSQL |
| `python-decouple` | Manejo de variables de entorno (`.env`) |
| `reportlab` | Generación del certificado de socio en PDF (RF.31) |
| `Pillow` | Manejo de imágenes: lo exige el `ImageField` de las imágenes de ejercicios (RF.8) |

### 2.3. Configurar variables de entorno

Copiá el archivo de ejemplo y completalo con tus datos de PostgreSQL:

```bash
# Windows
copy .env.example .env

# macOS / Linux
cp .env.example .env
```

Abrí `backend/.env` y ajustá `DB_PASSWORD` con la contraseña que pusiste al instalar PostgreSQL.

### 2.4. Migraciones y usuario administrador

Con el venv activado y parado en `backend/`:

```bash
python manage.py makemigrations
python manage.py migrate
python manage.py createsuperuser
```

Te va a pedir username, email y contraseña — con esto entrás al admin de Django
(`http://localhost:8000/admin`) y también podés usarlo como login de profesor en el frontend,
**siempre que además le asignes `rol = profesor` desde el admin** (el primer superusuario no
tiene rol asignado por defecto, se lo agregás manualmente la primera vez).

### 2.5. Levantar el servidor

```bash
python manage.py runserver
```

Debería quedar corriendo en `http://localhost:8000`. Probá abrir
`http://localhost:8000/admin` en el navegador — si ves el login de Django, el backend está OK.

---

## 3. Frontend (React) — paso a paso

Abrí una **segunda terminal** en VS Code (no cierres la del backend, tiene que seguir corriendo).

```bash
cd frontend
npm install
```

**Librerías que se instalan y para qué sirve cada una:**

| Librería | Uso |
|---|---|
| `react` / `react-dom` | Librería base de UI |
| `react-router-dom` | Ruteo entre pantallas (login, rutinas, admin, etc.) |
| `axios` | Cliente HTTP para consumir la API Django |
| `@tanstack/react-query` | Manejo de estado de datos remotos (cache, loading, refetch) |
| `vite` | Bundler/dev server (arranque rápido, hot reload) |
| `tailwindcss` + `postcss` + `autoprefixer` | Estilos utilitarios y responsive |
| `typescript` | Tipado estático |

Configurá la variable de entorno del frontend:

```bash
# Windows
copy .env.example .env

# macOS / Linux
cp .env.example .env
```

Por defecto ya apunta a `http://localhost:8000/api`, no hace falta tocarla si seguiste los pasos
anteriores tal cual.

Levantar el servidor de desarrollo:

```bash
npm run dev
```

Te va a abrir en `http://localhost:5173`. Ahí ya deberías ver la pantalla de login de Mega Gym.

---

## 4. Probar que todo esté conectado

1. Con **ambos servidores corriendo** (backend en :8000, frontend en :5173):
2. Entrá a `http://localhost:8000/admin`, logueate con el superusuario, y:
   - Abrí **Usuarios** → editá tu superusuario → poné `Rol = Profesor` y `Estado = Activo`.
   - Creá un usuario de prueba con `Rol = Alumno`, cargale un DNI.
3. Andá a `http://localhost:5173`, elegí "Soy profesor", entrá con tu usuario/contraseña →
   deberías caer en el panel de gestión de alumnos.
4. Cerrá sesión, elegí "Soy alumno", ingresá el DNI del alumno de prueba → deberías caer en
   "Mis rutinas" (vacío al principio, es esperado — todavía no le asignaste ninguna).

Si los cuatro pasos funcionan, la base está andando de punta a punta.

---

## 5. Estructura del proyecto

```
mega-gym/
├── backend/
│   ├── config/              # settings, urls raíz, wsgi/asgi
│   └── apps/
│       ├── usuarios/        # Usuario, Alumno/Profesor, Comentario, login (RF.1-4, 24-26, 29)
│       ├── ejercicios/      # Ejercicio, Accesorio (RF.8-9) + Peso, Serie, Repetición (ver 7.1)
│       ├── maquinas/        # Maquina, EstadoMaquina (RF.22-23)
│       ├── rutinas/         # Rutina, RutinaEjercicio, TipoRutina, Cronograma (RF.10-20)
│       ├── seguimiento/     # Seguimiento, LineaSeguimiento (RF.5-7)
│       └── socios/          # Socio, Descuento, certificado PDF (RF.21, 27-28, 30-31)
└── frontend/
    └── src/
        ├── api/              # clientes axios por dominio
        ├── context/          # AuthContext (sesión + rol)
        ├── routes/           # RutaProtegida (guard por rol, RNF.4)
        ├── components/
        │   ├── layout/       # Layout responsive (sidebar desktop / bottom-nav mobile)
        │   ├── ejercicios/   # selector y piezas de ejercicios para armar rutinas
        │   ├── seguimiento/  # HistorialPeso y FormPlanSeguimiento (alumno y profesor)
        │   └── ui/           # componentes reutilizables (TablaResponsive, modales)
        └── pages/
            ├── auth/         # Login (alumno por DNI, profesor por usuario/clave)
            ├── alumno/       # Rutinas, detalle de ejercicio, seguimiento
            └── profesor/     # Gestión de alumnos, rutinas, ejercicios, máquinas, socios
```

## 6. Estado del desarrollo

Todos los requerimientos funcionales del informe técnico tienen implementación, salvo los
puntos indicados en 6.1. Resumen por área (el detalle de cada RF está en los comentarios del código):

| Área | Requerimientos | Dónde |
|---|---|---|
| Usuarios, estado, profesor asignado | RF.1-4 | Profesor → Alumnos · Perfil |
| Plan de seguimiento e historial de peso | RF.5-7 | Alumno → Seguimiento · Profesor → Rutinas → Historial |
| Ejercicios, accesorios, máquinas del ejercicio | RF.8-9 | Profesor → Ejercicios |
| Peso, series y repeticiones | RF.10-11 | Armador de rutinas (por día) · ver 7.1 |
| Rutinas, tipos, cronograma y asociaciones | RF.12-20, CU13 | Profesor → Rutinas · Alumno → Mis rutinas |
| Descuentos y socios, constancia en PDF | RF.21, RF.27-28, RF.30-31 | Profesor → Socios · Perfil → Mi credencial |
| Máquinas y su estado | RF.22-23 | Profesor → Máquinas |
| Comentarios | RF.24-25 | Alumno → Seguimiento · ficha del alumno |
| Roles | RF.26 | Solo el administrador cambia el rol (ver 6.1) |

### 6.1. Pendiente o a decidir

- **RF.29 (estado de actividad del alumno):** el Perfil muestra el estado de *socio*, pero no el
  estado del *usuario* (Activo / Inactivo). Un alumno inactivo no puede iniciar sesión.
- **RF.26 (tipos de rol):** los roles son fijos (Alumno y Profesor) y solo el administrador puede
  cambiar el rol de un usuario. No hay pantalla para crear roles nuevos: los permisos de la app
  están definidos para esos dos roles.
- **Gráfico de evolución de peso (RF.6):** pospuesto para no sumar dependencias a la app; hoy se
  muestran el historial y una barra de avance hacia el objetivo.

## 7. Decisiones de diseño respecto del informe técnico

Diferencias conscientes entre la implementación y el informe, para tenerlas presentes en la defensa.

### 7.1. Peso, series y repeticiones (RF.10, RF.11)

El diagrama de clases de diseño (Anexo 3) modela `Peso`, `Serie` y `Repeticion` como clases
asociadas a `Ejercicio`. En la app, el peso, las series y las repeticiones se guardan como datos de
`RutinaEjercicio` (cada ejercicio dentro de una rutina y de un día), porque dependen de la rutina y
del día ("Sentadilla 4×10 con 40 kg el lunes"), no del ejercicio en sí.

**Decisión (dic. 2026): se conservan** las clases `Peso`, `Serie` y `Repeticion` (y sus endpoints
`/api/ejercicios/pesos/`, `/series/`, `/repeticiones/`) para que el código siga correspondiendo con
el diagrama, aunque ninguna pantalla las usa. Si más adelante se decide alinear todo, hay que
borrarlas (con su migración) y actualizar el diagrama.

### 7.2. Otras decisiones

- **Baja de usuarios (RF.1, RF.2):** es lógica, poniendo el estado en Inactivo. No hay borrado físico
  (`DELETE /api/usuarios/<id>/` responde 405), así se conserva el historial del alumno.
- **Peso actual del plan (RF.5, RF.6):** es siempre el del último registro del historial. Al crear el
  plan se guarda el primer registro con el peso de partida.
- **Rutinas del alumno (CU13):** el alumno ve solo sus rutinas activas. Con más de una, elige cuál ver
  (flujo alternativo 1); sin ninguna, ve el mensaje del flujo de excepción 2.
- **Organización de la rutina (CU13, paso 3):** el informe habla de elegir el grupo muscular; la app
  organiza la rutina por día de la semana y el grupo muscular es el "enfoque" del cronograma, que
  admite una entrada por día.
- **Constancia de socio (RF.30, RF.31):** se emite solo con la membresía vigente (estado Activo y
  vencimiento no pasado). La vigencia se calcula al momento: no cambia el estado guardado.

## 8. Tests

El backend tiene tests automáticos por app (`backend/apps/*/tests.py`). Con el entorno virtual
activado, desde `backend/`:

```bash
python manage.py test apps            # todos
python manage.py test apps.rutinas    # una app
```

Django crea una base de datos de prueba temporal y la borra al terminar: no toca los datos reales.

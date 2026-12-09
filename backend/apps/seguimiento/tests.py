"""
Tests del plan de seguimiento (RF.5, RF.6, RF.7) y del control de acceso por rol (RNF.4).
Correr con: python manage.py test apps.seguimiento
"""
from datetime import date, timedelta

from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from apps.usuarios.models import RolUsuario, Usuario
from .models import LineaSeguimiento, Seguimiento


def crear_usuario(username, rol, dni):
    return Usuario.objects.create_user(
        username=username, password="clave-de-prueba-123", dni=dni, apellido="Prueba", rol=rol
    )


def crear_plan(usuario):
    return Seguimiento.objects.create(
        usuario=usuario,
        objetivo="perdida_peso",
        fecha_inicio=date(2026, 1, 1),
        fecha_objetivo=date(2026, 6, 1),
        peso_actual=90,
        peso_objetivo=80,
    )


class LineaSeguimientoTests(APITestCase):
    """Un alumno solo puede cargar avances de peso en su propio plan."""

    def setUp(self):
        self.alumno = crear_usuario("alumno1", RolUsuario.ALUMNO, "1001")
        self.otro_alumno = crear_usuario("alumno2", RolUsuario.ALUMNO, "1002")
        self.profesor = crear_usuario("profe", RolUsuario.PROFESOR, "2001")
        self.plan_propio = crear_plan(self.alumno)
        self.plan_ajeno = crear_plan(self.otro_alumno)

    def test_alumno_carga_avance_en_su_plan(self):
        self.client.force_authenticate(self.alumno)
        r = self.client.post(
            "/api/seguimiento/lineas/", {"seguimiento": self.plan_propio.id, "peso_actualizacion": 88}
        )
        self.assertEqual(r.status_code, status.HTTP_201_CREATED)

    def test_alumno_no_puede_cargar_avance_en_plan_ajeno(self):
        self.client.force_authenticate(self.alumno)
        r = self.client.post(
            "/api/seguimiento/lineas/", {"seguimiento": self.plan_ajeno.id, "peso_actualizacion": 70}
        )
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(LineaSeguimiento.objects.filter(seguimiento=self.plan_ajeno).exists())

    def test_alumno_no_puede_mover_su_avance_a_plan_ajeno(self):
        linea = LineaSeguimiento.objects.create(seguimiento=self.plan_propio, peso_actualizacion=88)
        self.client.force_authenticate(self.alumno)
        r = self.client.patch(f"/api/seguimiento/lineas/{linea.id}/", {"seguimiento": self.plan_ajeno.id})
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)
        linea.refresh_from_db()
        self.assertEqual(linea.seguimiento, self.plan_propio)

    def test_profesor_carga_avance_en_cualquier_plan(self):
        self.client.force_authenticate(self.profesor)
        r = self.client.post(
            "/api/seguimiento/lineas/", {"seguimiento": self.plan_ajeno.id, "peso_actualizacion": 85}
        )
        self.assertEqual(r.status_code, status.HTTP_201_CREATED)


class CrearPlanDesdeProfesorTests(APITestCase):
    """CU02: el profesor crea el plan de un alumno; los errores no deben dar 500."""

    datos_plan = {
        "objetivo": "mantenimiento",
        "fecha_inicio": "2026-01-01",
        "fecha_objetivo": "2026-06-01",
        "peso_actual": 75,
        "peso_objetivo": 75,
    }

    def setUp(self):
        self.profesor = crear_usuario("profe", RolUsuario.PROFESOR, "2001")
        self.alumno = crear_usuario("alumno1", RolUsuario.ALUMNO, "1001")
        self.client.force_authenticate(self.profesor)

    def test_crea_plan_para_alumno(self):
        r = self.client.post("/api/seguimiento/", {**self.datos_plan, "usuario": self.alumno.id})
        self.assertEqual(r.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Seguimiento.objects.get().usuario, self.alumno)

    def test_sin_alumno_devuelve_400(self):
        r = self.client.post("/api/seguimiento/", self.datos_plan)
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)

    def test_alumno_inexistente_devuelve_400(self):
        r = self.client.post("/api/seguimiento/", {**self.datos_plan, "usuario": 9999})
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)

    def test_no_se_puede_asignar_plan_a_un_profesor(self):
        r = self.client.post("/api/seguimiento/", {**self.datos_plan, "usuario": self.profesor.id})
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)


class HistorialDePesoTests(APITestCase):
    """RF.5, RF.6, RF.7: historial de pesos y "peso actual" del plan."""

    def setUp(self):
        self.alumno = crear_usuario("alumno1", RolUsuario.ALUMNO, "1001")
        self.client.force_authenticate(self.alumno)
        self.hoy = timezone.localdate()
        r = self.client.post("/api/seguimiento/", {
            "objetivo": "perdida_peso",
            "fecha_inicio": str(self.hoy - timedelta(days=30)),
            "fecha_objetivo": str(self.hoy + timedelta(days=60)),
            "peso_actual": 90,
            "peso_objetivo": 80,
        })
        self.assertEqual(r.status_code, status.HTTP_201_CREATED)
        self.plan = Seguimiento.objects.get(pk=r.data["id"])

    def registrar(self, peso, fecha=None):
        datos = {"seguimiento": self.plan.id, "peso_actualizacion": peso}
        if fecha is not None:
            datos["fecha_actualizacion"] = str(fecha)
        return self.client.post("/api/seguimiento/lineas/", datos)

    def test_crear_plan_registra_el_peso_de_partida(self):
        linea = self.plan.lineas.get()
        self.assertEqual(linea.peso_actualizacion, 90)
        self.assertEqual(linea.fecha_actualizacion, self.plan.fecha_inicio)

    def test_registrar_peso_actualiza_el_peso_actual(self):
        r = self.registrar(87.5)
        self.assertEqual(r.status_code, status.HTTP_201_CREATED)
        self.assertEqual(r.data["fecha_actualizacion"], str(self.hoy))  # por defecto, hoy
        self.plan.refresh_from_db()
        self.assertEqual(self.plan.peso_actual, 87.5)
        self.assertEqual(self.plan.peso_inicial, 90)

    def test_pesaje_atrasado_no_pisa_al_ultimo(self):
        self.registrar(86)  # hoy
        r = self.registrar(88, fecha=self.hoy - timedelta(days=10))
        self.assertEqual(r.status_code, status.HTTP_201_CREATED)
        self.plan.refresh_from_db()
        self.assertEqual(self.plan.peso_actual, 86)

    def test_fecha_futura_rechazada(self):
        r = self.registrar(85, fecha=self.hoy + timedelta(days=1))
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)

    def test_fecha_anterior_al_inicio_rechazada(self):
        r = self.registrar(85, fecha=self.plan.fecha_inicio - timedelta(days=1))
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)

    def test_peso_no_positivo_rechazado(self):
        self.assertEqual(self.registrar(0).status_code, status.HTTP_400_BAD_REQUEST)

    def test_borrar_registro_recalcula_el_peso_actual(self):
        self.registrar(88, fecha=self.hoy - timedelta(days=5))
        r = self.registrar(70)  # cargado por error
        self.client.delete(f"/api/seguimiento/lineas/{r.data['id']}/")
        self.plan.refresh_from_db()
        self.assertEqual(self.plan.peso_actual, 88)

    def test_corregir_peso_desde_el_plan_queda_en_el_historial(self):
        r = self.client.patch(f"/api/seguimiento/{self.plan.id}/", {"peso_actual": 89})
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertEqual(self.plan.lineas.count(), 2)
        self.assertEqual(self.plan.lineas.first().peso_actualizacion, 89)

    def test_editar_plan_sin_tocar_el_peso_no_agrega_registros(self):
        self.client.patch(f"/api/seguimiento/{self.plan.id}/", {"objetivo": "mantenimiento"})
        self.assertEqual(self.plan.lineas.count(), 1)


class ReglasDelPlanTests(APITestCase):
    """CU02 - validar reglas de negocio del plan de seguimiento."""

    def setUp(self):
        self.alumno = crear_usuario("alumno1", RolUsuario.ALUMNO, "1001")
        self.client.force_authenticate(self.alumno)

    def crear(self, **cambios):
        datos = {
            "objetivo": "perdida_peso", "fecha_inicio": "2026-01-01", "fecha_objetivo": "2026-06-01",
            "peso_actual": 90, "peso_objetivo": 80, **cambios,
        }
        return self.client.post("/api/seguimiento/", datos)

    def test_fecha_objetivo_anterior_al_inicio_rechazada(self):
        r = self.crear(fecha_objetivo="2025-12-01")
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("fecha_objetivo", r.data)

    def test_peso_objetivo_no_positivo_rechazado(self):
        r = self.crear(peso_objetivo=0)
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)

    def test_edicion_parcial_valida_contra_lo_guardado(self):
        plan_id = self.crear().data["id"]
        r = self.client.patch(f"/api/seguimiento/{plan_id}/", {"fecha_objetivo": "2025-06-01"})
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)

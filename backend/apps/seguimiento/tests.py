"""
Tests del plan de seguimiento (RF.5, RF.6, RF.7) y del control de acceso por rol (RNF.4).
Correr con: python manage.py test apps.seguimiento
"""
from datetime import date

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

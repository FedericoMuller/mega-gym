"""
Tests de la constancia de socio activo (RF.28, RF.30, RF.31).
Correr con: python manage.py test apps.socios
"""
from datetime import timedelta

from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from apps.usuarios.models import RolUsuario, Usuario
from .models import EstadoSocio, Socio


class ConstanciaSocioTests(APITestCase):
    def setUp(self):
        self.alumno = Usuario.objects.create_user(
            username="alumno", password="clave-de-prueba-123", dni="1001", apellido="Prueba",
            rol=RolUsuario.ALUMNO,
        )
        self.hoy = timezone.localdate()
        self.client.force_authenticate(self.alumno)

    def crear_socio(self, estado, vencimiento):
        return Socio.objects.create(
            usuario=self.alumno, nombre="Ana", apellido="Prueba", dni="1001",
            fecha_inicio=self.hoy - timedelta(days=60), fecha_vencimiento=vencimiento, estado=estado,
        )

    def test_socio_activo_y_al_dia_descarga_el_pdf(self):
        self.crear_socio(EstadoSocio.ACTIVO, self.hoy + timedelta(days=10))
        r = self.client.get("/api/socios/certificado/")
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertEqual(r["Content-Type"], "application/pdf")

    def test_vence_hoy_todavia_es_vigente(self):
        self.crear_socio(EstadoSocio.ACTIVO, self.hoy)
        r = self.client.get("/api/socios/certificado/")
        self.assertEqual(r.status_code, status.HTTP_200_OK)

    def test_membresia_vencida_no_emite_constancia(self):
        self.crear_socio(EstadoSocio.ACTIVO, self.hoy - timedelta(days=1))
        r = self.client.get("/api/socios/certificado/")
        self.assertEqual(r.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(r.data["motivo"], "vencido")

    def test_socio_inactivo_no_emite_constancia(self):
        self.crear_socio(EstadoSocio.INACTIVO, self.hoy + timedelta(days=10))
        r = self.client.get("/api/socios/certificado/")
        self.assertEqual(r.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(r.data["motivo"], "inactivo")

    def test_sin_registro_de_socio_devuelve_404(self):
        r = self.client.get("/api/socios/certificado/")
        self.assertEqual(r.status_code, status.HTTP_404_NOT_FOUND)

    def test_listado_informa_la_vigencia(self):
        self.crear_socio(EstadoSocio.ACTIVO, self.hoy - timedelta(days=1))
        r = self.client.get("/api/socios/")
        socio = (r.data.get("results") if isinstance(r.data, dict) else r.data)[0]
        self.assertTrue(socio["membresia_vencida"])
        self.assertFalse(socio["esta_vigente"])

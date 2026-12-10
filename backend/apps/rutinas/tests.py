"""
Tests de visualización de rutinas (RF.13, CU13) y del cronograma (RF.16, RF.17).
Correr con: python manage.py test apps.rutinas
"""
from datetime import date

from rest_framework import status
from rest_framework.test import APITestCase

from apps.ejercicios.models import Ejercicio
from apps.usuarios.models import RolUsuario, Usuario
from .models import Cronograma, EstadoRutina, Rutina, RutinaEjercicio, normalizar_dia


def crear_usuario(username, rol, dni):
    return Usuario.objects.create_user(
        username=username, password="clave-de-prueba-123", dni=dni, apellido="Prueba", rol=rol
    )


def crear_rutina(usuario, nombre, estado=EstadoRutina.ACTIVA, fecha=date(2026, 11, 1)):
    return Rutina.objects.create(
        usuario=usuario, nombre=nombre, fecha_inicio=fecha, nivel="intermedio", estado=estado
    )


def nombres(respuesta):
    datos = respuesta.data.get("results", respuesta.data) if isinstance(respuesta.data, dict) else respuesta.data
    return [r["nombre"] for r in datos]


class VisualizarRutinaAlumnoTests(APITestCase):
    """CU13: el alumno ve solo sus rutinas activas."""

    def setUp(self):
        self.alumno = crear_usuario("alumno", RolUsuario.ALUMNO, "1001")
        self.profesor = crear_usuario("profe", RolUsuario.PROFESOR, "2001")

    def test_alumno_no_recibe_rutinas_inactivas(self):
        crear_rutina(self.alumno, "Vieja", EstadoRutina.INACTIVA, fecha=date(2026, 12, 1))
        crear_rutina(self.alumno, "Actual", fecha=date(2026, 10, 1))
        self.client.force_authenticate(self.alumno)
        self.assertEqual(nombres(self.client.get("/api/rutinas/")), ["Actual"])

    def test_alumno_con_varias_rutinas_activas_las_recibe_todas(self):
        # CU13 - Flujo alternativo 1: el frontend le permite elegir cuál ver
        crear_rutina(self.alumno, "Fuerza", fecha=date(2026, 11, 1))
        crear_rutina(self.alumno, "Cardio", fecha=date(2026, 12, 1))
        self.client.force_authenticate(self.alumno)
        self.assertEqual(nombres(self.client.get("/api/rutinas/")), ["Cardio", "Fuerza"])

    def test_alumno_con_todas_inactivas_no_recibe_ninguna(self):
        # CU13 - Flujo de excepción 2: el frontend muestra "no tenés rutinas asignadas"
        crear_rutina(self.alumno, "Vieja", EstadoRutina.INACTIVA)
        self.client.force_authenticate(self.alumno)
        self.assertEqual(nombres(self.client.get("/api/rutinas/")), [])

    def test_alumno_no_puede_ver_una_rutina_inactiva_por_id(self):
        rutina = crear_rutina(self.alumno, "Vieja", EstadoRutina.INACTIVA)
        self.client.force_authenticate(self.alumno)
        r = self.client.get(f"/api/rutinas/{rutina.id}/")
        self.assertEqual(r.status_code, status.HTTP_404_NOT_FOUND)

    def test_profesor_sigue_viendo_activas_e_inactivas(self):
        crear_rutina(self.alumno, "Vieja", EstadoRutina.INACTIVA)
        crear_rutina(self.alumno, "Actual")
        self.client.force_authenticate(self.profesor)
        r = self.client.get("/api/rutinas/", {"usuario": self.alumno.id})
        self.assertEqual(sorted(nombres(r)), ["Actual", "Vieja"])

    def test_no_se_marca_ejercicio_de_rutina_inactiva(self):
        rutina = crear_rutina(self.alumno, "Vieja", EstadoRutina.INACTIVA)
        ejercicio = Ejercicio.objects.create(nombre_ejercicio="Sentadilla")
        item = RutinaEjercicio.objects.create(rutina=rutina, ejercicio=ejercicio, dia="lun", series=3, repeticiones="10")
        self.client.force_authenticate(self.alumno)
        r = self.client.post(f"/api/rutinas/items/{item.id}/toggle/", {"fecha": "2026-12-07"})
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)


class CronogramaTests(APITestCase):
    """RF.16: el profesor crea y modifica el cronograma; RF.17: el alumno lo visualiza."""

    def setUp(self):
        self.profesor = crear_usuario("profe", RolUsuario.PROFESOR, "2001")
        self.alumno = crear_usuario("alumno", RolUsuario.ALUMNO, "1001")
        self.rutina = crear_rutina(self.alumno, "Fuerza")
        self.client.force_authenticate(self.profesor)

    def agregar(self, dia, enfoque="Espalda", rutina=None):
        return self.client.post(
            "/api/rutinas/cronograma/", {"rutina": (rutina or self.rutina).id, "dia": dia, "enfoque": enfoque}
        )

    def test_normaliza_el_dia(self):
        self.assertEqual(normalizar_dia("miercoles"), "Miércoles")
        self.assertEqual(normalizar_dia(" LUNES "), "Lunes")
        self.assertEqual(normalizar_dia("sab"), "Sábado")
        self.assertIsNone(normalizar_dia("Lunez"))

    def test_crea_entrada_con_el_dia_normalizado(self):
        r = self.agregar("miercoles")
        self.assertEqual(r.status_code, status.HTTP_201_CREATED)
        self.assertEqual(r.data["dia"], "Miércoles")

    def test_dia_invalido_rechazado(self):
        self.assertEqual(self.agregar("Lunez").status_code, status.HTTP_400_BAD_REQUEST)

    def test_enfoque_vacio_rechazado(self):
        self.assertEqual(self.agregar("Lunes", enfoque="   ").status_code, status.HTTP_400_BAD_REQUEST)

    def test_dia_repetido_en_la_misma_rutina_rechazado(self):
        self.agregar("Lunes")
        r = self.agregar("lunes", enfoque="Piernas")
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("dia", r.data)

    def test_mismo_dia_en_otra_rutina_permitido(self):
        self.agregar("Lunes")
        otra = crear_rutina(self.alumno, "Cardio")
        self.assertEqual(self.agregar("Lunes", rutina=otra).status_code, status.HTTP_201_CREATED)

    def test_profesor_modifica_una_entrada(self):
        entrada_id = self.agregar("Lunes").data["id"]
        r = self.client.patch(f"/api/rutinas/cronograma/{entrada_id}/", {"enfoque": "Pecho", "dia": "Martes"})
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        entrada = Cronograma.objects.get(pk=entrada_id)
        self.assertEqual((entrada.dia, entrada.enfoque), ("Martes", "Pecho"))

    def test_modificar_sin_cambiar_el_dia_no_choca_consigo_misma(self):
        entrada_id = self.agregar("Lunes").data["id"]
        r = self.client.patch(f"/api/rutinas/cronograma/{entrada_id}/", {"dia": "Lunes", "enfoque": "Pecho"})
        self.assertEqual(r.status_code, status.HTTP_200_OK)

    def test_mover_a_un_dia_ya_usado_rechazado(self):
        self.agregar("Lunes")
        martes_id = self.agregar("Martes").data["id"]
        r = self.client.patch(f"/api/rutinas/cronograma/{martes_id}/", {"dia": "Lunes"})
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)

    def test_se_ordena_de_lunes_a_domingo(self):
        for dia in ["Viernes", "Lunes", "Miércoles"]:
            self.agregar(dia)
        # Datos cargados antes de este cambio, con el día escrito a mano:
        Cronograma.objects.create(rutina=self.rutina, dia="sabado", enfoque="Viejo")
        Cronograma.objects.create(rutina=self.rutina, dia="mar", enfoque="Viejo")
        esperado = ["Lunes", "Martes", "Miércoles", "Viernes", "Sábado"]  # ordenados y con el nombre completo
        r = self.client.get("/api/rutinas/cronograma/", {"rutina": self.rutina.id})
        datos = r.data.get("results", r.data) if isinstance(r.data, dict) else r.data
        self.assertEqual([c["dia"] for c in datos], esperado)
        detalle = self.client.get(f"/api/rutinas/{self.rutina.id}/").data["cronograma"]
        self.assertEqual([c["dia"] for c in detalle], esperado)

    def test_alumno_no_puede_modificar_el_cronograma(self):
        entrada_id = self.agregar("Lunes").data["id"]
        self.client.force_authenticate(self.alumno)
        r = self.client.patch(f"/api/rutinas/cronograma/{entrada_id}/", {"enfoque": "Pecho"})
        self.assertEqual(r.status_code, status.HTTP_403_FORBIDDEN)

    def test_alumno_ve_solo_el_cronograma_de_rutinas_activas(self):
        self.agregar("Lunes")
        inactiva = crear_rutina(self.alumno, "Vieja", EstadoRutina.INACTIVA)
        Cronograma.objects.create(rutina=inactiva, dia="Martes", enfoque="Piernas")
        self.client.force_authenticate(self.alumno)
        r = self.client.get("/api/rutinas/cronograma/")
        datos = r.data.get("results", r.data) if isinstance(r.data, dict) else r.data
        self.assertEqual([c["dia"] for c in datos], ["Lunes"])

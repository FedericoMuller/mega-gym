"""
Tests de gestión de usuarios (RF.1, RF.2, RF.3, RF.26) y acceso por rol (RNF.4).
Correr con: python manage.py test apps.usuarios
"""
from rest_framework import status
from rest_framework.test import APITestCase

from .models import EstadoUsuario, RolUsuario, Usuario


def crear_usuario(username, rol, dni, **extra):
    return Usuario.objects.create_user(
        username=username, password="clave-de-prueba-123", dni=dni, apellido="Prueba", rol=rol, **extra
    )


class BajaDeUsuariosTests(APITestCase):
    """RF.1/RF.2: no hay baja física; la baja es lógica, por estado."""

    def setUp(self):
        self.admin = crear_usuario("admin", RolUsuario.PROFESOR, "1", is_superuser=True, is_staff=True)
        self.profesor = crear_usuario("profe", RolUsuario.PROFESOR, "2001")
        self.alumno = crear_usuario("alumno", RolUsuario.ALUMNO, "1001")

    def test_profesor_no_puede_borrar_al_admin(self):
        self.client.force_authenticate(self.profesor)
        r = self.client.delete(f"/api/usuarios/{self.admin.id}/")
        self.assertEqual(r.status_code, status.HTTP_405_METHOD_NOT_ALLOWED)
        self.assertTrue(Usuario.objects.filter(pk=self.admin.pk).exists())

    def test_nadie_puede_borrar_usuarios_ni_el_admin(self):
        self.client.force_authenticate(self.admin)
        r = self.client.delete(f"/api/usuarios/{self.alumno.id}/")
        self.assertEqual(r.status_code, status.HTTP_405_METHOD_NOT_ALLOWED)
        self.assertTrue(Usuario.objects.filter(pk=self.alumno.pk).exists())

    def test_profesor_da_de_baja_logica_a_un_alumno(self):
        self.client.force_authenticate(self.profesor)
        r = self.client.patch(f"/api/usuarios/{self.alumno.id}/", {"estado": EstadoUsuario.INACTIVO})
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.alumno.refresh_from_db()
        self.assertEqual(self.alumno.estado, EstadoUsuario.INACTIVO)


class EdicionEntreProfesoresTests(APITestCase):
    """RNF.4: un profesor gestiona alumnos y su propio perfil, no a otros profesores."""

    def setUp(self):
        self.admin = crear_usuario("admin", RolUsuario.PROFESOR, "1", is_superuser=True, is_staff=True)
        self.profesor = crear_usuario("profe", RolUsuario.PROFESOR, "2001")
        self.otro_profesor = crear_usuario("profe2", RolUsuario.PROFESOR, "2002")

    def test_profesor_no_puede_desactivar_a_otro_profesor(self):
        self.client.force_authenticate(self.profesor)
        r = self.client.patch(f"/api/usuarios/{self.otro_profesor.id}/", {"estado": EstadoUsuario.INACTIVO})
        self.assertEqual(r.status_code, status.HTTP_403_FORBIDDEN)
        self.otro_profesor.refresh_from_db()
        self.assertEqual(self.otro_profesor.estado, EstadoUsuario.ACTIVO)

    def test_profesor_no_puede_desactivar_al_admin(self):
        self.client.force_authenticate(self.profesor)
        r = self.client.patch(f"/api/usuarios/{self.admin.id}/", {"estado": EstadoUsuario.INACTIVO})
        self.assertEqual(r.status_code, status.HTTP_403_FORBIDDEN)

    def test_profesor_edita_su_propio_perfil(self):
        self.client.force_authenticate(self.profesor)
        r = self.client.patch(f"/api/usuarios/{self.profesor.id}/", {"first_name": "Nuevo"})
        self.assertEqual(r.status_code, status.HTTP_200_OK)

    def test_profesor_no_puede_cambiar_roles(self):
        alumno = crear_usuario("alumno", RolUsuario.ALUMNO, "1001")
        self.client.force_authenticate(self.profesor)
        r = self.client.patch(f"/api/usuarios/{alumno.id}/", {"rol": RolUsuario.PROFESOR})
        self.assertEqual(r.status_code, status.HTTP_403_FORBIDDEN)
        alumno.refresh_from_db()
        self.assertEqual(alumno.rol, RolUsuario.ALUMNO)

    def test_admin_puede_modificar_a_otro_profesor(self):
        self.client.force_authenticate(self.admin)
        r = self.client.patch(f"/api/usuarios/{self.profesor.id}/", {"estado": EstadoUsuario.INACTIVO})
        self.assertEqual(r.status_code, status.HTTP_200_OK)


class AutoedicionAlumnoTests(APITestCase):
    """RF.3: el alumno solo modifica nombre, apellido y fecha de nacimiento propios."""

    def setUp(self):
        self.alumno = crear_usuario("alumno", RolUsuario.ALUMNO, "1001")
        self.otro_alumno = crear_usuario("alumno2", RolUsuario.ALUMNO, "1002")
        self.client.force_authenticate(self.alumno)

    def test_alumno_no_puede_cambiar_su_estado_ni_su_dni(self):
        r = self.client.patch(
            f"/api/usuarios/{self.alumno.id}/",
            {"first_name": "Juan", "estado": EstadoUsuario.INACTIVO, "dni": "9999"},
        )
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.alumno.refresh_from_db()
        self.assertEqual(self.alumno.first_name, "Juan")
        self.assertEqual(self.alumno.estado, EstadoUsuario.ACTIVO)
        self.assertEqual(self.alumno.dni, "1001")

    def test_alumno_no_puede_editar_a_otro_alumno(self):
        r = self.client.patch(f"/api/usuarios/{self.otro_alumno.id}/", {"first_name": "X"})
        self.assertEqual(r.status_code, status.HTTP_403_FORBIDDEN)


class LoginAlumnoTests(APITestCase):
    def test_dni_inexistente_sugiere_contactar_al_profesor(self):
        # CU13 - Flujo de excepción 3
        r = self.client.post("/api/usuarios/auth/login-alumno/", {"dni": "99999999"})
        self.assertEqual(r.status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(r.data["detail"], "No se encontraron datos para ese DNI, por favor contactar al profesor.")

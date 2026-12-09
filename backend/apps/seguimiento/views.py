from django.contrib.auth import get_user_model
from django.db import transaction
from rest_framework import viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated

from apps.usuarios.models import RolUsuario
from .models import Seguimiento, LineaSeguimiento
from .serializers import SeguimientoSerializer, LineaSeguimientoSerializer

Usuario = get_user_model()


class SeguimientoViewSet(viewsets.ModelViewSet):
    """
    RF.5, RF.6, RF.7: crear/modificar/visualizar plan de seguimiento (Alumno crea el suyo,
    Profesor puede asociarlo a un usuario). Sigue el flujo del diagrama de secuencia
    "Crear plan de seguimiento": validar datos -> validar reglas de negocio -> guardar.
    """
    serializer_class = SeguimientoSerializer

    def get_queryset(self):
        user = self.request.user
        if not user.es_profesor:
            return Seguimiento.objects.filter(usuario=user)  # RF.6: alumno ve su propio plan
        qs = Seguimiento.objects.all()
        usuario_id = self.request.query_params.get("usuario")
        if usuario_id:
            qs = qs.filter(usuario_id=usuario_id)
        return qs

    def perform_create(self, serializer):
        # Si es alumno, el plan se asocia a sí mismo (RF.5)
        if self.request.user.es_profesor:
            usuario = self._alumno_del_request()  # RF.7: el profesor indica el alumno
        else:
            usuario = self.request.user
        with transaction.atomic():
            plan = serializer.save(usuario=usuario)
            # El historial arranca con el peso de partida, en la fecha de inicio del plan.
            plan.registrar_peso(plan.peso_actual, fecha=plan.fecha_inicio)

    def perform_update(self, serializer):
        peso_anterior = serializer.instance.peso_actual
        with transaction.atomic():
            plan = serializer.save()
            # Si se corrige el peso actual desde el formulario del plan, queda registrado
            # en el historial (así "peso actual" y último registro siempre coinciden).
            if plan.peso_actual != peso_anterior:
                plan.registrar_peso(plan.peso_actual)

    def _alumno_del_request(self):
        """
        CU02 - Flujo de excepción 1: si el profesor intenta gestionar un usuario que no
        existe (o no es alumno), se informa el error en vez de fallar con un 500.
        """
        usuario_id = self.request.data.get("usuario")
        if not usuario_id:
            raise ValidationError({"usuario": "Indicá el alumno al que pertenece el plan."})
        try:
            return Usuario.objects.get(pk=usuario_id, rol=RolUsuario.ALUMNO)
        except (Usuario.DoesNotExist, ValueError, TypeError):
            raise ValidationError({"usuario": "El usuario no está registrado como alumno en el sistema."})


class LineaSeguimientoViewSet(viewsets.ModelViewSet):
    """
    RF.5, RF.6, RF.7: historial de pesos del plan de seguimiento. El alumno registra,
    corrige o borra los pesajes de su propio plan; el profesor, los de cualquier alumno.
    Después de cada cambio se recalcula el peso actual del plan.
    """
    permission_classes = [IsAuthenticated]
    serializer_class = LineaSeguimientoSerializer

    def get_queryset(self):
        user = self.request.user
        if user.es_profesor:
            return LineaSeguimiento.objects.all()
        return LineaSeguimiento.objects.filter(seguimiento__usuario=user)

    @transaction.atomic
    def perform_create(self, serializer):
        linea = serializer.save()
        linea.seguimiento.actualizar_peso_actual()

    @transaction.atomic
    def perform_update(self, serializer):
        plan_anterior = serializer.instance.seguimiento
        linea = serializer.save()
        linea.seguimiento.actualizar_peso_actual()
        if plan_anterior.pk != linea.seguimiento_id:
            plan_anterior.actualizar_peso_actual()

    @transaction.atomic
    def perform_destroy(self, instance):
        plan = instance.seguimiento
        instance.delete()
        plan.actualizar_peso_actual()

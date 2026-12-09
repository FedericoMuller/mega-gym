from django.db.models import Prefetch
from django.shortcuts import get_object_or_404
from rest_framework import viewsets, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.usuarios.permissions import EsProfesor
from .models import (
    TipoRutina, Rutina, RutinaEjercicio, RutinaEjercicioCompletado, Cronograma, EstadoRutina,
)
from .serializers import TipoRutinaSerializer, RutinaSerializer, RutinaWriteSerializer, CronogramaSerializer


class TipoRutinaViewSet(viewsets.ModelViewSet):
    """RF.14, RF.15: crear/modificar (profesor), visualizar (alumno y profesor)."""
    queryset = TipoRutina.objects.all()
    serializer_class = TipoRutinaSerializer

    def get_permissions(self):
        if self.request.method not in ("GET", "HEAD", "OPTIONS"):
            return [EsProfesor()]
        return [IsAuthenticated()]


class CronogramaViewSet(viewsets.ModelViewSet):
    """RF.16, RF.17: cronograma de una rutina (día, enfoque)."""
    serializer_class = CronogramaSerializer

    def get_permissions(self):
        if self.request.method not in ("GET", "HEAD", "OPTIONS"):
            return [EsProfesor()]
        return [IsAuthenticated()]

    def get_queryset(self):
        qs = Cronograma.objects.ordenado_por_dia()  # de lunes a domingo
        if not self.request.user.es_profesor:
            # RF.17: el alumno ve el cronograma de sus rutinas activas
            qs = qs.filter(rutina__usuario=self.request.user, rutina__estado=EstadoRutina.ACTIVA)
        rutina_id = self.request.query_params.get("rutina")
        if rutina_id:
            qs = qs.filter(rutina_id=rutina_id)
        return qs


class RutinaViewSet(viewsets.ModelViewSet):
    """
    RF.12, RF.13, RF.18, RF.19, RF.20.
    La lógica de create/update sigue el diagrama de secuencia "Crear rutina" /
    "Modificar rutina" del informe: validar datos -> aplicar reglas de negocio ->
    persistir -> confirmar. Los pasos 2 y 3 (validar/reglas) se resuelven acá;
    si la app crece, migrar a una capa de servicios (services.py) separada del view.
    """
    queryset = Rutina.objects.all().prefetch_related(
        "items__ejercicio",
        "items__completados",
        Prefetch("cronograma", queryset=Cronograma.objects.ordenado_por_dia()),
    )

    def get_serializer_class(self):
        if self.action in ("create", "update", "partial_update"):
            return RutinaWriteSerializer
        return RutinaSerializer

    def _datos_lectura(self, rutina):
        """Rutina recién guardada, serializada con el formato de lectura (items completos)."""
        rutina = self.queryset.get(pk=rutina.pk)
        return RutinaSerializer(rutina, context=self.get_serializer_context()).data

    def get_queryset(self):
        user = self.request.user
        qs = self.queryset.order_by("-fecha_inicio", "-id")
        if not user.es_profesor:
            # RF.13 / CU13: el alumno ve solo sus rutinas ACTIVAS. Una rutina que el profesor
            # desactivó deja de estar asignada: si no queda ninguna, el frontend muestra el
            # mensaje del flujo de excepción 2; si hay más de una, permite elegir (flujo alt. 1).
            return qs.filter(usuario=user, estado=EstadoRutina.ACTIVA)
        usuario_id = self.request.query_params.get("usuario")
        if usuario_id:
            qs = qs.filter(usuario_id=usuario_id)
        return qs

    def get_permissions(self):
        if self.request.method not in ("GET", "HEAD", "OPTIONS"):
            return [EsProfesor()]
        return [IsAuthenticated()]

    def create(self, request, *args, **kwargs):
        # Paso "Validar datos de rutina" del diagrama de secuencia
        serializer = self.get_serializer(data=request.data)
        if not serializer.is_valid():
            # Rama [Datos inválidos] -> Mostrar error de validación
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        # Rama [Datos válidos] -> Almacenar nueva rutina
        self.perform_create(serializer)
        return Response(self._datos_lectura(serializer.instance), status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", False)
        serializer = self.get_serializer(self.get_object(), data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        return Response(self._datos_lectura(serializer.instance))

    def partial_update(self, request, *args, **kwargs):
        kwargs["partial"] = True
        return self.update(request, *args, **kwargs)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def alternar_completado(request, item_id):
    """RF.13: el alumno marca/desmarca un ejercicio de su rutina como realizado en una fecha."""
    item = get_object_or_404(RutinaEjercicio, pk=item_id)
    if item.rutina.usuario_id != request.user.id:
        raise PermissionDenied("Esta rutina no te pertenece.")
    if item.rutina.estado != EstadoRutina.ACTIVA:
        raise ValidationError({"detail": "La rutina no está activa."})

    fecha = request.data.get("fecha")
    if not fecha:
        raise ValidationError({"fecha": "Este campo es obligatorio."})

    completado, creado = RutinaEjercicioCompletado.objects.get_or_create(item=item, fecha=fecha)
    if not creado:
        completado.delete()
        return Response({"completado": False})
    return Response({"completado": True})

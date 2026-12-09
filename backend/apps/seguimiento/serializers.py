from django.utils import timezone
from rest_framework import serializers
from .models import Seguimiento, LineaSeguimiento


class LineaSeguimientoSerializer(serializers.ModelSerializer):
    """Un registro de peso (pesaje) del historial de un plan de seguimiento."""

    class Meta:
        model = LineaSeguimiento
        fields = ["id", "seguimiento", "fecha_actualizacion", "peso_actualizacion"]
        read_only_fields = ["id"]
        extra_kwargs = {"fecha_actualizacion": {"required": False}}  # por defecto, hoy

    def validate_seguimiento(self, plan):
        """
        RNF.4: el alumno solo puede cargar avances en su propio plan de seguimiento
        (tanto al crear una línea como al modificarla). El profesor puede cargarlos
        en el plan de cualquier alumno (RF.7).
        """
        usuario = self.context["request"].user
        if not usuario.es_profesor and plan.usuario_id != usuario.id:
            raise serializers.ValidationError("Este plan de seguimiento no te pertenece.")
        return plan

    def validate_peso_actualizacion(self, peso):
        if peso <= 0:
            raise serializers.ValidationError("El peso tiene que ser mayor a 0.")
        return peso

    def validate(self, datos):
        """Reglas de negocio: la fecha del pesaje no puede ser futura ni anterior al plan."""
        plan = datos.get("seguimiento") or getattr(self.instance, "seguimiento", None)
        fecha = datos.get("fecha_actualizacion")
        if fecha is not None:
            if fecha > timezone.localdate():
                raise serializers.ValidationError(
                    {"fecha_actualizacion": "No se puede registrar un peso con fecha futura."}
                )
            if plan and fecha < plan.fecha_inicio:
                raise serializers.ValidationError(
                    {"fecha_actualizacion": "La fecha no puede ser anterior al inicio del plan."}
                )
        return datos


class SeguimientoSerializer(serializers.ModelSerializer):
    lineas = LineaSeguimientoSerializer(many=True, read_only=True)
    peso_inicial = serializers.FloatField(read_only=True)

    class Meta:
        model = Seguimiento
        fields = [
            "id", "usuario", "objetivo", "fecha_inicio", "fecha_objetivo",
            "peso_inicial", "peso_actual", "peso_objetivo", "lineas",
        ]
        read_only_fields = ["id", "usuario"]

    def validate(self, datos):
        """
        CU02 - "validar reglas de negocio" del diagrama de secuencia "Crear plan de
        seguimiento": la fecha objetivo tiene que ser posterior a la de inicio y los
        pesos tienen que ser positivos. En una edición parcial se completan los datos
        que no vinieron con los del plan guardado.
        """
        def valor(campo):
            if campo in datos:
                return datos[campo]
            return getattr(self.instance, campo, None)

        errores = {}
        inicio, objetivo = valor("fecha_inicio"), valor("fecha_objetivo")
        if inicio and objetivo and objetivo <= inicio:
            errores["fecha_objetivo"] = "La fecha objetivo tiene que ser posterior a la fecha de inicio."
        for campo in ("peso_actual", "peso_objetivo"):
            peso = valor(campo)
            if peso is not None and peso <= 0:
                errores[campo] = "El peso tiene que ser mayor a 0."
        if errores:
            raise serializers.ValidationError(errores)
        return datos

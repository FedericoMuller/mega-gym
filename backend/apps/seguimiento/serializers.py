from rest_framework import serializers
from .models import Seguimiento, LineaSeguimiento


class LineaSeguimientoSerializer(serializers.ModelSerializer):
    class Meta:
        model = LineaSeguimiento
        fields = ["id", "seguimiento", "fecha_actualizacion", "peso_actualizacion"]
        read_only_fields = ["id", "fecha_actualizacion"]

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


class SeguimientoSerializer(serializers.ModelSerializer):
    lineas = LineaSeguimientoSerializer(many=True, read_only=True)

    class Meta:
        model = Seguimiento
        fields = [
            "id", "usuario", "objetivo", "fecha_inicio", "fecha_objetivo",
            "peso_actual", "peso_objetivo", "lineas",
        ]
        read_only_fields = ["id", "usuario"]

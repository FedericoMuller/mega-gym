import re

from django.db import transaction
from rest_framework import serializers

from apps.ejercicios.serializers import EjercicioSerializer
from .models import (
    TipoRutina, Rutina, RutinaEjercicio, RutinaEjercicioCompletado, Cronograma, normalizar_dia,
)

PATRON_REPETICIONES = re.compile(r"^(\d{1,3})(?:-(\d{1,3}))?$")


class TipoRutinaSerializer(serializers.ModelSerializer):
    class Meta:
        model = TipoRutina
        fields = ["id", "nombre"]


class CronogramaSerializer(serializers.ModelSerializer):
    """
    RF.16: crear y modificar el cronograma (día, enfoque). Reglas de negocio:
    el día tiene que ser un día de la semana y no puede repetirse en la misma rutina.
    """

    class Meta:
        model = Cronograma
        fields = ["id", "rutina", "dia", "enfoque"]

    def to_representation(self, instancia):
        datos = super().to_representation(instancia)
        # Entradas cargadas antes de validar el día ("lun", "miercoles"): se muestran con el nombre completo.
        datos["dia"] = normalizar_dia(datos["dia"]) or datos["dia"]
        return datos

    def validate_dia(self, dia):
        normalizado = normalizar_dia(dia)
        if normalizado is None:
            raise serializers.ValidationError("Elegí un día de la semana (de lunes a domingo).")
        return normalizado

    def validate_enfoque(self, enfoque):
        enfoque = enfoque.strip()
        if not enfoque:
            raise serializers.ValidationError("Indicá el enfoque del día (por ejemplo, Espalda).")
        return enfoque

    def validate(self, datos):
        rutina = datos.get("rutina") or getattr(self.instance, "rutina", None)
        dia = datos.get("dia") or getattr(self.instance, "dia", None)
        repetidos = Cronograma.objects.filter(rutina=rutina, dia__iexact=dia)
        if self.instance is not None:
            repetidos = repetidos.exclude(pk=self.instance.pk)
        if rutina and dia and repetidos.exists():
            raise serializers.ValidationError({"dia": f"La rutina ya tiene una entrada para el {dia}."})
        return datos


class RutinaEjercicioSerializer(serializers.ModelSerializer):
    """Lectura: el ejercicio completo con su día, series, repeticiones y fechas completadas."""
    ejercicio = EjercicioSerializer(read_only=True)
    completados = serializers.SerializerMethodField()

    class Meta:
        model = RutinaEjercicio
        fields = ["id", "dia", "orden", "series", "repeticiones", "peso", "ejercicio", "completados"]

    def get_completados(self, obj) -> list[str]:
        return [c.fecha.isoformat() for c in obj.completados.all()]


class RutinaSerializer(serializers.ModelSerializer):
    """
    Serializer de lectura: los ejercicios vienen en `items`, cada uno con su día,
    series y repeticiones (el alumno tiene una lista distinta por día).
    """
    items = RutinaEjercicioSerializer(many=True, read_only=True)
    cronograma = CronogramaSerializer(many=True, read_only=True)
    tipo_rutina = TipoRutinaSerializer(read_only=True)

    class Meta:
        model = Rutina
        fields = [
            "id", "usuario", "nombre", "tipo_rutina", "fecha_inicio", "objetivo",
            "nivel", "estado", "items", "cronograma", "plan_seguimiento",
        ]


class RutinaEjercicioWriteSerializer(serializers.ModelSerializer):
    # RF.10: peso del ejercicio dentro de esa rutina. Opcional (ej. ejercicios
    # de peso corporal como flexiones no llevan carga).
    peso = serializers.CharField(max_length=15, required=False, allow_blank=True)

    class Meta:
        model = RutinaEjercicio
        fields = ["ejercicio", "dia", "series", "repeticiones", "peso"]

    def validate_series(self, valor):
        if not 1 <= valor <= 20:
            raise serializers.ValidationError("Las series deben estar entre 1 y 20.")
        return valor

    def validate_repeticiones(self, valor):
        valor = valor.replace(" ", "")
        coincidencia = PATRON_REPETICIONES.match(valor)
        if not coincidencia:
            raise serializers.ValidationError("Usá un número (10) o un rango (8-10).")
        minimo, maximo = coincidencia.group(1), coincidencia.group(2)
        if int(minimo) < 1 or (maximo is not None and int(maximo) < int(minimo)):
            raise serializers.ValidationError("Las repeticiones no son válidas.")
        return valor

    def validate_peso(self, valor):
        return valor.strip()


class RutinaWriteSerializer(serializers.ModelSerializer):
    """
    RF.12, RF.18, RF.19, RF.20: crear/modificar rutina junto con sus ejercicios por día.
    `items` reemplaza por completo la lista de ejercicios de la rutina.
    """
    nombre = serializers.CharField(max_length=100)
    items = RutinaEjercicioWriteSerializer(many=True)

    class Meta:
        model = Rutina
        fields = [
            "id", "usuario", "nombre", "tipo_rutina", "fecha_inicio", "objetivo",
            "nivel", "estado", "items", "plan_seguimiento",
        ]

    def validate_items(self, items):
        if not items:
            raise serializers.ValidationError("La rutina necesita al menos un ejercicio.")
        vistos = set()
        for item in items:
            clave = (item["dia"], item["ejercicio"].pk)
            if clave in vistos:
                raise serializers.ValidationError(
                    f"'{item['ejercicio']}' está repetido en el mismo día."
                )
            vistos.add(clave)
        return items

    @staticmethod
    def _guardar_items(rutina, items):
        RutinaEjercicio.objects.bulk_create(
            RutinaEjercicio(rutina=rutina, orden=orden, **datos)
            for orden, datos in enumerate(items)
        )

    @transaction.atomic
    def create(self, validated_data):
        items = validated_data.pop("items")
        rutina = super().create(validated_data)
        self._guardar_items(rutina, items)
        return rutina

    @transaction.atomic
    def update(self, instance, validated_data):
        items = validated_data.pop("items", None)
        rutina = super().update(instance, validated_data)
        if items is not None:
            rutina.items.all().delete()
            self._guardar_items(rutina, items)
        return rutina

import unicodedata

from django.db import models
from django.conf import settings


class NivelRutina(models.TextChoices):
    """<<enum: Rutina>> Nivel = Adaptativo, Intermedio, Avanzado"""
    ADAPTATIVO = "adaptativo", "Adaptativo"
    INTERMEDIO = "intermedio", "Intermedio"
    AVANZADO = "avanzado", "Avanzado"


class EstadoRutina(models.TextChoices):
    """<<enum: Rutina>> estado = Activa, Inactiva"""
    ACTIVA = "activa", "Activa"
    INACTIVA = "inactiva", "Inactiva"


class DiaSemana(models.TextChoices):
    LUNES = "lun", "Lunes"
    MARTES = "mar", "Martes"
    MIERCOLES = "mie", "Miércoles"
    JUEVES = "jue", "Jueves"
    VIERNES = "vie", "Viernes"
    SABADO = "sab", "Sábado"
    DOMINGO = "dom", "Domingo"


class TipoRutina(models.Model):
    """RF.14, RF.15: tipos de rutina (Incluye: nombre del tipo de rutina)."""
    nombre = models.CharField(max_length=100)

    def __str__(self):
        return self.nombre


class Rutina(models.Model):
    """
    RF.12, RF.13: crear/modificar/visualizar rutina.
    Incluye: fecha de inicio, objetivo, nivel, estado.
    """
    usuario = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="rutinas"
    )  # RF.19: asociar la rutina con un usuario
    tipo_rutina = models.ForeignKey(
        TipoRutina, on_delete=models.SET_NULL, null=True, related_name="rutinas"
    )
    nombre = models.CharField(max_length=100, blank=True)
    fecha_inicio = models.DateField()
    objetivo = models.CharField(max_length=200, blank=True)  # se muestra como "Descripción"
    nivel = models.CharField(max_length=15, choices=NivelRutina.choices)
    estado = models.CharField(
        max_length=10, choices=EstadoRutina.choices, default=EstadoRutina.ACTIVA
    )
    plan_seguimiento = models.ForeignKey(
        "seguimiento.Seguimiento",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="rutinas",
    )  # RF.20: asociar la rutina con un plan de seguimiento

    def __str__(self):
        return f"Rutina {self.id} - {self.usuario}"


class RutinaEjercicio(models.Model):
    """
    RF.18 + RF.10 + RF.11: ejercicio de una rutina para un día de la semana, con
    las series, las repeticiones (por serie) y el peso a realizar. El alumno tiene
    una lista distinta de ejercicios por cada día.

    Decisión de diseño: el peso, las series y las repeticiones se guardan ACÁ y no
    en las clases Peso / Serie / Repeticion del diagrama (ejercicios/models.py),
    porque dependen de la rutina y del día, no del ejercicio en sí.
    """
    rutina = models.ForeignKey(Rutina, on_delete=models.CASCADE, related_name="items")
    ejercicio = models.ForeignKey(
        "ejercicios.Ejercicio", on_delete=models.CASCADE, related_name="usos_en_rutinas"
    )
    dia = models.CharField(max_length=3, choices=DiaSemana.choices)
    orden = models.PositiveSmallIntegerField(default=0)
    series = models.PositiveSmallIntegerField()
    repeticiones = models.CharField(max_length=15)  # "10" o un rango, ej. "8-10"
    # Opcional: hay ejercicios de peso corporal sin carga (ej. flexiones).
    peso = models.CharField(max_length=15, blank=True)  # ej. "40kg" o "40-45kg"

    class Meta:
        ordering = ["orden", "id"]

    def __str__(self):
        return f"{self.get_dia_display()}: {self.ejercicio} {self.series}x{self.repeticiones}"


class RutinaEjercicioCompletado(models.Model):
    """
    El alumno marca un ejercicio de su rutina como realizado en una fecha
    puntual (un mismo RutinaEjercicio se repite cada semana, por eso se
    guarda la fecha y no solo el día).
    """
    item = models.ForeignKey(RutinaEjercicio, on_delete=models.CASCADE, related_name="completados")
    fecha = models.DateField()

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["item", "fecha"], name="unico_completado_por_fecha")
        ]

    def __str__(self):
        return f"{self.item} completado el {self.fecha}"


def _sin_tildes(texto):
    return "".join(
        c for c in unicodedata.normalize("NFD", texto) if unicodedata.category(c) != "Mn"
    ).lower()


# Días válidos del cronograma, en orden de la semana: "Lunes", "Martes", ..., "Domingo".
DIAS_CRONOGRAMA = [etiqueta for _, etiqueta in DiaSemana.choices]


def normalizar_dia(texto):
    """
    "lunes", "LUNES", "Miercoles", "mie" -> "Lunes", "Miércoles".
    Devuelve None si el texto no es un día de la semana.
    """
    buscado = _sin_tildes((texto or "").strip())
    for valor, etiqueta in DiaSemana.choices:
        if buscado in (valor, _sin_tildes(etiqueta)):
            return etiqueta
    return None


class CronogramaQuerySet(models.QuerySet):
    def ordenado_por_dia(self):
        """Ordena las entradas de lunes a domingo (las que no son un día válido, al final)."""
        casos = [
            models.When(dia__iexact=variante, then=models.Value(i))
            for i, (valor, etiqueta) in enumerate(DiaSemana.choices)
            for variante in {etiqueta, _sin_tildes(etiqueta), valor}
        ]
        return self.annotate(
            orden_dia=models.Case(*casos, default=models.Value(99), output_field=models.IntegerField())
        ).order_by("orden_dia", "id")


class Cronograma(models.Model):
    """
    RF.16, RF.17: cronograma de la rutina (Incluye: dia, enfoque).
    El día se guarda como el nombre del día de la semana ("Lunes"...) y cada día
    aparece una sola vez por rutina (validado en CronogramaSerializer).
    """
    rutina = models.ForeignKey(Rutina, on_delete=models.CASCADE, related_name="cronograma")
    dia = models.CharField(max_length=20)
    enfoque = models.CharField(max_length=100)  # ej: Espalda, Biceps, Triceps, Hombros

    objects = CronogramaQuerySet.as_manager()

    def __str__(self):
        return f"{self.dia} - {self.enfoque}"

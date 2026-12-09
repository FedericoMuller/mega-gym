from django.db import models
from django.conf import settings
from django.utils import timezone


class TipoObjetivo(models.TextChoices):
    """<<enum: TipoObjetivo>>"""
    PERDIDA_PESO = "perdida_peso", "Pérdida de peso"
    INCREMENTO_MUSCULAR = "incremento_muscular", "Incremento muscular"
    RECOMPOSICION_CORPORAL = "recomposicion_corporal", "Recomposición corporal"
    MANTENIMIENTO = "mantenimiento", "Mantenimiento"


class Seguimiento(models.Model):
    """
    RF.5, RF.6, RF.7: plan de seguimiento del alumno.
    Incluye: objetivo, fecha de inicio, fecha de fin, peso actual, peso objetivo,
    fecha de actualización.
    """
    usuario = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="planes_seguimiento"
    )
    objetivo = models.CharField(max_length=30, choices=TipoObjetivo.choices)
    fecha_inicio = models.DateField()
    fecha_objetivo = models.DateField()
    peso_actual = models.FloatField()
    peso_objetivo = models.FloatField()

    class Meta:
        ordering = ["-fecha_inicio", "-id"]  # el plan más reciente primero

    def __str__(self):
        return f"Seguimiento {self.id} - {self.usuario}"

    @property
    def peso_inicial(self):
        """Peso con el que arrancó el plan: el primer registro del historial."""
        primera = self.lineas.order_by("fecha_actualizacion", "id").first()
        return primera.peso_actualizacion if primera else self.peso_actual

    def registrar_peso(self, peso, fecha=None):
        """Agrega un registro al historial y actualiza el peso actual del plan."""
        linea = self.lineas.create(
            peso_actualizacion=peso, fecha_actualizacion=fecha or timezone.localdate()
        )
        self.actualizar_peso_actual()
        return linea

    def actualizar_peso_actual(self):
        """
        RF.6: el "peso actual" del plan es siempre el del último registro del historial
        (por fecha). Se llama después de agregar, modificar o borrar un registro.
        Si el historial queda vacío, se conserva el último valor conocido.
        """
        ultima = self.lineas.order_by("-fecha_actualizacion", "-id").first()
        if ultima and self.peso_actual != ultima.peso_actualizacion:
            self.peso_actual = ultima.peso_actualizacion
            self.save(update_fields=["peso_actual"])


class LineaSeguimiento(models.Model):
    """
    Historial de avances (pesajes) dentro de un plan de seguimiento.
    La fecha por defecto es hoy, pero se puede indicar un pesaje de un día anterior.
    """
    seguimiento = models.ForeignKey(
        Seguimiento, on_delete=models.CASCADE, related_name="lineas"
    )
    fecha_actualizacion = models.DateField(default=timezone.localdate)
    peso_actualizacion = models.FloatField()

    class Meta:
        ordering = ["-fecha_actualizacion", "-id"]

    def __str__(self):
        return f"{self.fecha_actualizacion}: {self.peso_actualizacion} kg"

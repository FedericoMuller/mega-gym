from django.db import models


class Accesorio(models.Model):
    """RF.9: Accesorio/Elemento (Incluye: descripción)."""
    descripcion = models.CharField(max_length=200)

    def __str__(self):
        return self.descripcion


class CategoriaEjercicio(models.TextChoices):
    PECHO = "pecho", "Pecho"
    ESPALDA = "espalda", "Espalda"
    PIERNAS = "piernas", "Piernas"
    HOMBROS = "hombros", "Hombros"
    BRAZOS = "brazos", "Brazos"
    CORE = "core", "Core"
    CARDIO = "cardio", "Cardio"


class TipoEjercicio(models.TextChoices):
    COMPUESTO = "compuesto", "Compuesto"
    AISLAMIENTO = "aislamiento", "Aislamiento"


class Ejercicio(models.Model):
    """RF.8: Ejercicio (Incluye: nombre de ejercicio, URL ejercicio)."""
    nombre_ejercicio = models.CharField(max_length=150)
    url_ejercicio = models.URLField(blank=True, null=True)
    categoria = models.CharField(max_length=10, choices=CategoriaEjercicio.choices, blank=True)
    tipo = models.CharField(max_length=12, choices=TipoEjercicio.choices, blank=True)
    imagen = models.ImageField(upload_to="ejercicios/", blank=True, null=True)
    # RF.9: el equipamiento/elemento de un ejercicio es una lista abierta de Accesorio
    # (el profesor puede agregar nuevos desde la pantalla de Ejercicios), no un enum fijo.
    accesorios = models.ManyToManyField(Accesorio, blank=True, related_name="ejercicios")
    maquinas = models.ManyToManyField(
        "maquinas.Maquina", blank=True, related_name="ejercicios"
    )

    def __str__(self):
        return self.nombre_ejercicio


# ---------------------------------------------------------------------------
# DECISIÓN DE DISEÑO (punto 9, dic. 2026): Peso, Serie y Repeticion se CONSERVAN.
#
# Son clases del diagrama de clases de diseño del informe técnico (Anexo 3),
# asociadas a Ejercicio, y se mantienen para que el código siga correspondiendo
# con ese diagrama. Sin embargo, la aplicación NO las usa:
#
# el peso, las series y las repeticiones que el profesor carga (RF.10) y que el
# alumno y el profesor ven (RF.11) se guardan como atributos de
# rutinas.RutinaEjercicio (series, repeticiones, peso), porque dependen de la
# rutina y del día ("Sentadilla 4x10 con 40 kg el lunes"), no del ejercicio en
# sí: el mismo ejercicio se usa con cargas distintas en rutinas distintas.
#
# Sus endpoints (/api/ejercicios/pesos/, /series/, /repeticiones/) siguen
# disponibles, pero ninguna pantalla los usa. Si más adelante se decide alinear
# todo, hay que borrar estas clases (con su migración) y actualizar el diagrama.
# ---------------------------------------------------------------------------


class Peso(models.Model):
    """RF.10 (diagrama de clases): peso de un ejercicio. Sin uso: ver la decisión de arriba."""
    ejercicio = models.ForeignKey(Ejercicio, on_delete=models.CASCADE, related_name="pesos")
    cantidad = models.IntegerField()


class Serie(models.Model):
    """RF.10 (diagrama de clases): series de un ejercicio. Sin uso: ver la decisión de arriba."""
    ejercicio = models.ForeignKey(Ejercicio, on_delete=models.CASCADE, related_name="series")
    cantidad = models.IntegerField()


class Repeticion(models.Model):
    """RF.10 (diagrama de clases): repeticiones de una serie. Sin uso: ver la decisión de arriba."""
    serie = models.ForeignKey(Serie, on_delete=models.CASCADE, related_name="repeticiones")
    cantidad = models.IntegerField()

from django.db import models

PEOPLE = {
    'Иванов И.И.': 'Ведущий специалист отдела предварительного согласования',
    'Волеволев В.В.': 'Директор дирекции дирекционных директив',
    'Согласов А.М.': 'Начальник отдела согласования согласований',
    'Петрова Е.Н.': 'Советник генерального советника',
    'Круглов О.О.': 'Начальник управления межуправленческого взаимодействия',
    'Бумажнов Б.Б.': 'Руководитель службы контроля постановки на контроль',
    'Сидорова Т.В.': 'Секретарь комиссии по сокращению числа комиссий',
    'Задержкин П.С.': 'Заместитель директора по вопросам заместительства',
}
KINDS = {'ПР': 'Поручение', 'СЗ': 'Служебная записка', 'СС': 'Согласование согласования',
         'ДД': 'Дирекционная директива', 'УО': 'Уведомление об уведомлении', 'АКТ': 'Акт'}


class Document(models.Model):
    creator = models.ForeignKey("Employee", null=True, on_delete=models.PROTECT, related_name="created_docs")
    assignee = models.ForeignKey("Employee", null=True, on_delete=models.PROTECT, related_name="assigned_docs")
    kind = models.CharField(max_length=5)
    author = models.CharField(max_length=80)
    owner = models.CharField(max_length=80)
    title = models.CharField(max_length=300)
    body = models.TextField()
    due = models.DateField()
    urgent = models.BooleanField(default=False)
    state = models.CharField(max_length=30)
    history = models.JSONField(default=list)
    updated = models.DateTimeField()
    version = models.PositiveIntegerField(default=1)
    favorite = models.BooleanField(default=False)
    unread = models.BooleanField(default=True)


class Employee(models.Model):
    user = models.OneToOneField("auth.User", on_delete=models.PROTECT)
    name = models.CharField(max_length=80, unique=True)
    job = models.CharField(max_length=160)
    invite_digest = models.CharField(max_length=64, unique=True, null=True)
    expires = models.DateTimeField(null=True)


class Receipt(models.Model):
    employee = models.ForeignKey(Employee, on_delete=models.PROTECT)
    document = models.ForeignKey(Document, on_delete=models.CASCADE)
    favorite = models.BooleanField(default=False)
    unread = models.BooleanField(default=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["employee", "document"], name="personal_receipt")
        ]

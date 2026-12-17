import secrets
from datetime import timedelta

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.contrib.auth.models import User
from django.core.exceptions import ValidationError
from django.db import transaction, IntegrityError
from django.utils import timezone

from desk.models import Employee
from desk.accounts import digest


class Command(BaseCommand):
    help = "Создать учётную запись и выдать код на 24 часа"

    def add_arguments(self, parser):
        parser.add_argument("username")
        parser.add_argument("name")
        parser.add_argument("job")
        parser.add_argument("--renew", action="store_true", help="Заменить неиспользованный код")

    def handle(self, username, name, job, renew=False, **options):
        if settings.DEMO:
            raise CommandError("Приглашения недоступны в деморежиме")
        code = secrets.token_urlsafe(24)
        try:
            with transaction.atomic():
                if renew:
                    employee = Employee.objects.select_for_update().select_related("user").filter(
                        user__username=username.strip(), user__is_active=False,
                        name=name.strip(), job=job.strip(), invite_digest__isnull=False).first()
                    if not employee:
                        raise CommandError("Не найдено неиспользованное приглашение с этими реквизитами")
                    user = employee.user
                else:
                    user = User(username=username.strip(), is_active=False)
                    user.set_unusable_password()
                    user.full_clean(validate_unique=False)
                    user.save()
                    employee = Employee(user=user, name=name.strip(), job=job.strip())
                employee.invite_digest = digest(code)
                employee.expires = timezone.now()+timedelta(days=1)
                employee.full_clean()
                employee.save()
        except IntegrityError:
            raise CommandError("Логин или имя уже заняты")
        except ValidationError as exc:
            raise CommandError(str(exc))
        self.stdout.write(f"Логин {user.username} · /activate/ · 24 ч\n{code}")

import json
from datetime import date

from django.conf import settings
from django.contrib.auth.views import redirect_to_login
from django.core.exceptions import RequestDataTooBig
from django.core.paginator import Paginator
from django.db import transaction
from django.db.models import Count, F, Q
from django.http import JsonResponse
from django.shortcuts import render
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_http_methods

from .models import Document, Employee, Receipt, PEOPLE, KINDS


@never_cache
@ensure_csrf_cookie
def home(request):
    if not settings.DEMO and not request.user.is_authenticated:
        return redirect_to_login("/")
    return render(request, "index.html")


def error(message, status=400):
    return JsonResponse({"error": message}, status=status)


def employee_for(request):
    if not settings.DEMO and request.user.is_authenticated:
        return Employee.objects.filter(user=request.user, user__is_active=True).first()


def visible(employee):
    if settings.DEMO:
        return Document.objects.filter(creator__isnull=True).annotate(
            starred=F("favorite"), pending=F("unread"))
    return Document.objects.filter(receipt__employee=employee, creator__isnull=False).annotate(
        starred=F("receipt__favorite"), pending=F("receipt__unread"))


COLUMNS = ("id", "kind", "title", "author", "owner", "due", "state", "urgent",
           "version", "updated", "starred", "pending")


def serialize(row):
    row["favorite"] = row.pop("starred")
    row["unread"] = row.pop("pending")
    return row


@never_cache
@require_http_methods(["GET"])
def detail(request, pk):
    employee = employee_for(request)
    if not settings.DEMO and not employee:
        return error("Требуется вход", 401)
    if pk < 2**63:
        row = visible(employee).filter(pk=pk).values(*COLUMNS, "body", "history").first()
        if row:
            return JsonResponse(serialize(row))
    return error("Документ недоступен", 404)


def inbox(request, employee, actor, people):
    rows = visible(employee)
    active = ~Q(state__in=["Черновик", "Исполнено"])
    mine = Q(owner=actor) if settings.DEMO else Q(assignee=employee)
    made = Q(author=actor) if settings.DEMO else Q(creator=employee)
    filters = {
        "Входящие": active & mine,
        "Исходящие": made & ~Q(state="Черновик"),
        "Черновики": made & Q(state="Черновик"),
        "Избранное": Q(starred=True),
        "Просроченные": active & mine & Q(due__lt=timezone.localdate()),
        "Все документы": Q(),
        "Поручения": Q(kind="ПР"),
        "Согласования": Q(state="На согласовании"),
        "На контроле": Q(urgent=True) & active,
        "Исполненные": Q(state="Исполнено"),
    }
    totals = rows.aggregate(**{f"n{i}": Count("id", filter=v) if v else Count("id")
                               for i, v in enumerate(filters.values())})
    counts = {name: totals[f"n{i}"] for i, name in enumerate(filters)}
    params = request.GET
    rows = rows.filter(filters.get(params.get("folder", "Входящие"), Q()))
    if params.get("day"):
        rows = rows.filter(due=date.fromisoformat(params["day"]))
    term = params.get("q", "").strip()[:150]
    if term:
        query = Q()
        for field in ("title", "body", "author", "owner", "state", "kind"):
            query |= Q(**{field + "__icontains": term})
        number = term.split("/")[0].split("-")[-1]
        if number.isdecimal() and len(number) < 18:
            query |= Q(id=int(number) - 1462)
        rows = rows.filter(query)
    sort = {"num": "id", "unread": "pending"}.get(params.get("sort"), params.get("sort"))
    if sort not in COLUMNS:
        sort = "updated"
    order = ("" if params.get("dir") == "1" else "-") + sort
    rows = rows.order_by(order, "-id").values(*COLUMNS, issued=F("history__0__time"))
    page = Paginator(rows, 30).get_page(params.get("page", 1))
    return JsonResponse(dict(docs=[serialize(row) for row in page], counts=counts,
                             page=page.number, pages=page.paginator.num_pages,
                             total=page.paginator.count, people=people, kinds=KINDS,
                             me=actor, demo=settings.DEMO))


@never_cache
@require_http_methods(["GET", "POST"])
def documents(request):
    employee = employee_for(request)
    if not settings.DEMO and not employee:
        return error("Требуется вход", 401)
    try:
        if request.method == "GET":
            if settings.DEMO:
                actor = request.GET.get("actor", next(iter(PEOPLE)))
                people = PEOPLE
            else:
                actor = employee.name
                people = dict(Employee.objects.filter(user__is_active=True).values_list("name", "job"))
            if actor not in people:
                raise ValueError
            return inbox(request, employee, actor, people)
        if request.content_type != "application/json":
            return error("Необходим JSON", 415)
        data = json.loads(request.body)
        if not isinstance(data, dict):
            raise ValueError
        with transaction.atomic():
            return change(data, employee)
    except RequestDataTooBig:
        return error("Превышен размер документа", 413)
    except (ValueError, KeyError, TypeError, AttributeError, OverflowError, RecursionError):
        return error("Проверьте реквизиты документа")


def change(data, employee):
    action = data["action"]
    if settings.DEMO:
        actor = data["actor"]
        if actor not in PEOPLE:
            raise ValueError
    else:
        actor = employee.name
        if data.get("actor", actor) != actor:
            return error("Сотрудник не соответствует сеансу", 403)
    existing = data.get("id")
    if existing is not None:
        if type(existing) is not int or not 0 < existing < 2**63:
            raise ValueError
        doc = visible(employee).select_for_update().filter(pk=existing).first()
        if not doc:
            return error("Документ недоступен", 404)
        if type(data["version"]) is not int or doc.version != data["version"]:
            return error("Карточка изменена. Обновите список.", 409)
        if action in ("favorite", "read"):
            fields = {"favorite": not doc.starred} if action == "favorite" else {"unread": False}
            if settings.DEMO:
                Document.objects.filter(pk=existing).update(**fields)
            else:
                Receipt.objects.filter(document=doc, employee=employee).update(**fields)
            return JsonResponse({"id": doc.pk})
        if (doc.owner != actor if settings.DEMO else doc.assignee_id != employee.pk):
            return error("Операция доступна только текущему исполнителю.", 403)
        if len(doc.history) >= 200:
            return error("Исчерпан лимит операций по документу.")
    else:
        doc = Document(author=actor, owner=actor, creator=employee, assignee=employee,
                       state="Черновик")
    now = timezone.localtime()
    note = data.get("note", "").strip()
    if len(note) > 4000 or "\0" in note:
        raise ValueError
    target = data.get("target")
    if action in ("send", "delegate"):
        if settings.DEMO:
            if target not in PEOPLE:
                raise ValueError
        else:
            recipient = Employee.objects.filter(name=target, user__is_active=True).first()
            if not recipient:
                return error("Укажите действующего сотрудника")
            doc.assignee = recipient
    if action in ("send", "draft") and doc.state in ("Черновик", "На доработке"):
        doc.title, doc.body = data["title"].strip(), data["body"].strip()
        doc.kind, doc.due = data["kind"], date.fromisoformat(data["due"])
        doc.urgent = bool(data.get("urgent"))
        if (doc.kind not in KINDS or not 0 < len(doc.title) <= 300 or
                not 0 < len(doc.body) <= 30000 or "\0" in doc.title + doc.body):
            return error("Заполните тему и содержание документа.")
        if action == "send":
            doc.state, doc.owner, label = "На согласовании", target, "Направлено на согласование"
        else:
            label = "Сохранено"
    elif doc.state in ("На согласовании", "На исполнении"):
        if not note:
            return error("СЭД-00418. Укажите обоснование принятого решения.")
        if action == "delegate" and target != actor:
            doc.owner, label = target, "Делегировано"
        elif action == "return":
            doc.assignee = doc.creator
            doc.owner, doc.state, label = doc.author, "На доработке", "Возвращено на доработку"
        elif action == "approve" and doc.state == "На согласовании":
            doc.assignee = doc.creator
            doc.owner, doc.state, label = doc.author, "На исполнении", "Согласовано"
        elif action == "finish" and doc.state == "На исполнении":
            doc.state = label = "Исполнено"
        else:
            raise ValueError
    else:
        raise ValueError
    doc.updated, doc.unread = now, doc.owner != actor
    doc.history.append(dict(actor=actor, label=label, target=doc.owner, note=note, time=now.isoformat()))
    if existing:
        changes = {f.name: getattr(doc, f.attname) for f in doc._meta.fields
                   if f.name not in ("id", "favorite", "version")}
        if not Document.objects.filter(pk=doc.pk, version=doc.version).update(
                version=doc.version+1, **changes):
            return error("Карточка изменена. Обновите список.", 409)
    else:
        doc.save()
    if employee:
        Receipt.objects.update_or_create(document=doc, employee=employee, defaults={"unread": False})
        if doc.assignee_id != employee.pk:
            Receipt.objects.update_or_create(document=doc, employee=doc.assignee, defaults={"unread": True})
    return JsonResponse({"id": doc.pk})

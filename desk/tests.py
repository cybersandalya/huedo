from io import StringIO
from datetime import timedelta

from django.contrib.auth.models import User
from django.core.management import call_command
from django.test import Client, TestCase, override_settings
from django.utils import timezone
from .models import Document, Employee, PEOPLE


@override_settings(DEMO=False, PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class AccessTests(TestCase):
    def setUp(self):
        self.people = []
        for i, (name, job) in enumerate(list(PEOPLE.items())[:3]):
            self.people.append(Employee.objects.create(
                user=User.objects.create_user(username=f"user{i}"), name=name, job=job))
        self.author, self.manager, self.deputy = self.people
        self.data = dict(target=self.manager.name, kind="СЗ", title="О согласовании",
                         body="Согласовать", due="2026-12-20")
        self.as_user(self.author)

    def as_user(self, employee):
        self.client.force_login(employee.user)

    def step(self, action, expected=200, **extra):
        r = self.client.post("/api/", {**self.data, "action": action, **extra},
                             content_type="application/json")
        self.assertEqual(r.status_code, expected, r.content)
        if expected == 200:
            self.card = f"/api/documents/{r.json()['id']}/"
            doc = self.client.get(self.card).json()
            self.data.update(id=doc["id"], version=doc["version"])
            return doc

    def test_route(self):
        self.step("draft")
        self.step("send")
        self.as_user(self.manager)
        self.step("delegate", target=self.deputy.name, note="Проработать")
        self.as_user(self.deputy)
        self.step("return", note="Усилить канцелярит")
        self.as_user(self.author)
        self.step("send", body="Обеспечить обеспечение")
        self.as_user(self.manager)
        doc = self.step("approve", note="Замечаний нет")
        self.assertEqual(doc["owner"], self.author.name)
        self.as_user(self.author)
        doc = self.step("finish", note="Обеспечено")
        self.assertEqual(doc["state"], "Исполнено")
        self.assertEqual(len(doc["history"]), 7)
        self.step("finish", 400, note="Повторно")

    def test_permissions(self):
        self.step("draft")
        self.as_user(self.manager)
        self.assertEqual(self.client.get(self.card).status_code, 404)
        self.step("favorite", 404)
        self.as_user(self.author)
        self.step("send")
        self.step("approve", 403, actor=self.manager.name, note="Сам")
        self.step("approve", 403, note="Сам")
        self.as_user(self.deputy)
        self.assertEqual(self.client.get("/api/?folder=all").json()["total"], 0)
        self.assertEqual(self.client.get(self.card).status_code, 404)
        self.step("read", 404)
        self.as_user(self.manager)
        self.step("approve", 400, note=" ")
        self.step("approve", 409, version=1, note="Поздно")
        self.assertEqual(Document.objects.get().version, 2)

    def test_personal_flags(self):
        self.step("send")
        self.step("favorite")
        self.as_user(self.manager)
        d = self.client.get(self.card).json()
        self.assertFalse(d["favorite"])
        self.assertTrue(d["unread"])
        self.assertFalse(self.step("read")["unread"])
        self.as_user(self.author)
        self.assertTrue(self.client.get(self.card).json()["favorite"])

    def test_session_and_csrf(self):
        c = Client(enforce_csrf_checks=True)
        self.assertEqual(c.get("/").status_code, 302)
        self.assertEqual(c.get("/api/").status_code, 401)
        self.assertEqual(c.get("/api/documents/1/").status_code, 401)
        c.force_login(self.author.user)
        self.assertEqual(c.post("/api/", {}).status_code, 403)
        self.assertIn("no-store", c.get("/api/")["Cache-Control"])

    def test_page(self):
        for i in range(31):
            self.step("send", id=None, title=f"Запрос {i}")
        self.as_user(self.manager)
        page = self.client.get("/api/").json()
        self.assertEqual(page["counts"]["Входящие"], 31)
        self.assertEqual(len(page["docs"]), 30)
        self.assertNotIn("history", page["docs"][0])
        self.assertNotIn("body", page["docs"][0])
        self.assertTrue(page["docs"][0]["issued"])
        self.assertEqual(len(self.client.get("/api/?page=2").json()["docs"]), 1)
        self.assertEqual(self.client.get("/api/", {"q":"Запрос 27"}).json()["total"], 1)

    def test_invite(self):
        stream = StringIO()
        call_command("invite", "novikov", "Новиков Н.Н.", "Секретарь", stdout=stream)
        code = stream.getvalue().splitlines()[-1]
        credentials = dict(code=code, new_password1="S-7rU_k8xtvT", new_password2="S-7rU_k8xtvT")
        c = Client()
        self.assertEqual(c.post("/activate/", credentials).status_code, 302)
        self.assertEqual(c.get("/api/").json()["me"], "Новиков Н.Н.")
        self.assertEqual(c.post("/logout/").status_code, 302)
        self.assertEqual(c.get("/api/").status_code, 401)
        self.assertContains(c.post("/activate/", credentials), "Код недействителен")
        self.assertEqual(c.post("/login/", dict(username="novikov", password=credentials["new_password1"])).status_code, 302)

    def test_expired(self):
        stream = StringIO()
        call_command("invite", "expired", "Истёк И.И.", "Секретарь", stdout=stream)
        Employee.objects.filter(user__username="expired").update(expires=timezone.now()-timedelta(days=1))
        c = Client()
        self.assertContains(c.post("/activate/", {"code":stream.getvalue().splitlines()[-1]}),
                            "Код недействителен")

    def test_renew(self):
        codes = []
        for renew in [False, True]:
            stream = StringIO()
            call_command("invite", "temp", "Сотрудник А.А.", "Советник",
                         renew=renew, stdout=stream)
            codes.append(stream.getvalue().splitlines()[-1])
        c = Client()
        self.assertContains(c.post("/activate/", {"code": codes[0]}), "Код недействителен")
        self.assertNotContains(c.post("/activate/", {"code": codes[1]}), "Код недействителен")


@override_settings(DEMO=True)
class DemoTests(TestCase):
    def test_seed(self):
        call_command("seed")
        call_command("seed")
        self.assertEqual(Document.objects.count(), 24)
        self.assertIn("3. О невозможности", Document.objects.first().body)
        self.assertEqual(self.client.get("/api/").json()["total"], 16)

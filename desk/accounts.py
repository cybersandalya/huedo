import hashlib

from django import forms
from django.contrib.auth import login
from django.contrib.auth.forms import SetPasswordForm
from django.db import transaction
from django.shortcuts import redirect, render
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.debug import sensitive_post_parameters
from django.views.decorators.http import require_http_methods

from .models import Employee


def digest(code):
    return hashlib.sha256(code.strip().encode()).hexdigest()


class ActivationForm(forms.Form):
    code = forms.CharField(label="Код приглашения", max_length=100,
                           widget=forms.PasswordInput(attrs={"autocomplete": "off"}))


@sensitive_post_parameters()
@never_cache
@require_http_methods(["GET", "POST"])
def activate(request):
    if request.user.is_authenticated:
        return redirect("/")
    form = ActivationForm(request.POST if request.method == "POST" else None)
    passwords = SetPasswordForm(None)
    if form.is_valid():
        with transaction.atomic():
            account = Employee.objects.select_for_update().select_related("user").filter(
                invite_digest=digest(form.cleaned_data["code"]), expires__gt=timezone.now(),
                user__is_active=False).first()
            if account:
                passwords = SetPasswordForm(account.user, request.POST)
                if passwords.is_valid():
                    account.user.is_active = True
                    user = passwords.save()
                    account.invite_digest = account.expires = None
                    account.save(update_fields=["invite_digest", "expires"])
                    login(request, user)
                    return redirect("/")
            else:
                form.add_error("code", "Код недействителен или срок приглашения истёк.")
    return render(request, "access.html", {"form": form, "passwords": passwords, "activation": True})

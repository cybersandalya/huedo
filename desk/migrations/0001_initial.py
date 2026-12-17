from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
    ]

    operations = [
        migrations.CreateModel(
            name='Document',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('kind', models.CharField(max_length=5)),
                ('author', models.CharField(max_length=80)),
                ('owner', models.CharField(max_length=80)),
                ('title', models.CharField(max_length=300)),
                ('body', models.TextField()),
                ('due', models.DateField()),
                ('urgent', models.BooleanField(default=False)),
                ('state', models.CharField(max_length=30)),
                ('history', models.JSONField(default=list)),
                ('updated', models.DateTimeField()),
                ('version', models.PositiveIntegerField(default=1)),
                ('favorite', models.BooleanField(default=False)),
                ('unread', models.BooleanField(default=True)),
            ],
        ),
    ]

from ingestion.celery_app import app
from ingestion.tasks import ping


def test_ping_eager() -> None:
    app.conf.task_always_eager = True
    app.conf.task_eager_propagates = True
    assert ping.delay().get() == "pong"

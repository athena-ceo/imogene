# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
# Built from the top of the repository, because the server needs the genetic engine beside it.
FROM python:3.12-slim
WORKDIR /imogene/server
COPY server/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY genome /imogene/genome
RUN pip install --no-cache-dir -e /imogene/genome
COPY server/alembic.ini .
COPY server/alembic alembic
COPY server/app app
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]

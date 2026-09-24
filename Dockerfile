FROM python:3.14-slim

ENV PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

# Dependencies first, so this layer is reused when only the code changes.
COPY requirements.txt .
RUN pip install -r requirements.txt

COPY main.py .

# The API doesn't need root.
RUN useradd --system --uid 10001 app
USER app

EXPOSE 8000
# DATABASE_URL comes from the environment.
CMD ["fastapi", "run", "main.py", "--host", "0.0.0.0", "--port", "8000"]

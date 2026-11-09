FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir pandas numpy
COPY tradebot ./tradebot
ENTRYPOINT ["python", "-m", "tradebot"]
CMD ["live", "--symbols", "SPY", "--dry-run"]

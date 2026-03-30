#!/bin/sh
set -e

echo --- IMPORTING DATA ---

docker compose up -d db

docker compose --profile seed run --rm seed

echo --- DATA IMPORT COMPLETE ---

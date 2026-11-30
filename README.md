# Wealth Manager (v2.0.6)

A personal wealth tracking and market data ingestion platform designed to log expenses, monitor income streams, and track Indian equity portfolio performance with automated 15-second background market updates.

## Overview

Wealth Manager combines a lightweight multi-runtime backend (`server.py` and `server.mjs`) with an automated Python data pipeline (`updater.py`) and a responsive web dashboard. It continuously fetches and refreshes equity pricing data while organizing personal financial records into a unified local interface.

## Architecture & Repository Structure

```text
Wealth-Manager/
├── css/              # Dashboard stylesheets and UI themes
├── js/               # Client-side state management, charts, and API bindings
├── updater/          # Modular background ingestion scripts and data fetchers
├── index.html        # Main portfolio and expense tracking interface
├── server.py         # Primary Python HTTP/API server and universal server manager
├── server.mjs        # Node.js server runtime entry point
├── updater.py        # Automated 15-second market data ingestion and refresh pipeline
├── package.json      # Node dependencies and runtime configuration
└── VERSION           # Current release tracker (v2.0.6)

# Implementation Plan: Bilingual Book Maker EN->VI

## Overview
Based on user request to build a web-based English to Vietnamese bilingual book maker. Due to the sandbox environment constraints, this project is implemented as a React + Express Node.js application, not a Python/FastAPI backend. It mocks some of the Python `bilingual_book_maker` features by sending chunks of texts natively to `@google/genai` translating EN to VI via the Gemini API.

## Phases

### Phase 1: Setup
- [x] Convert generic React/Vite sandbox into an Express + Vite full-stack app.
- [x] Install shadcn/ui and necessary UI components.
- [x] Modify `package.json` to execute `server.ts` via `tsx`.

### Phase 2: Backend Wrapper
- [x] Create an in-memory job queue for long-running translations.
- [x] Implement `/api/upload` boundary that stores files via `multer` locally.
- [x] Implement the `processJob` background function which streams the text to Gemini line by line.
- [x] Mock pricing and chunk metrics since this is an MVP without complex library wrappers.

### Phase 3: Frontend Interface
- [x] Construct Next.js-like dashboard using React 19 over Vite.
- [x] Drag & drop box to upload .txt and .md files (EPUB simulation).
- [x] Real-time Server-Sent Events (SSE) component capturing progress to `App.tsx`.
- [x] Model Selection and Vietnamese System Tone toggles.
- [x] Estimator display update logic based on file size.

### Phase 4: Deploy
- The project environment automatically hosts and exposes port 3000 mapping internally to 443 publicly with Google Cloud Run. Deployment is continuous inside the AI Studio infrastructure.

## Notes
Because this environment runs Node instead of Python/FastAPI, it handles `.txt`/`.md` parsing using baseline array splitting. For robust EPUB manipulation, users are strongly advised to run the original Python repo locally or containerize it via standard VPS architectures as mentioned in the user prompt.

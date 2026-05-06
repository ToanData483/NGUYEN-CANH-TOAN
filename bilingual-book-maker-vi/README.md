# Bilingual Book Maker EN→VI

An optimized tool to translate English Text/Markdown files into English-Vietnamese bilingual format natively in the browser. Emulates the popular `yihong0618/bilingual_book_maker` experience adapted for a Node.js + React environment.

## Technologies
- **Frontend**: React 19 + Vite + shadcn/ui + Tailwind CSS
- **Backend**: Express + Server-Sent Events (SSE)
- **AI Core**: `@google/genai` (Node.js SDK) 
- **Upload Context**: `multer`

## Running Locally

Because this project is built for the AI Studio live preview context, you will need to run the `server.ts` script using Node or TSX.

1. Install dependencies:
```bash
npm install
```

2. Add your environment variables in `.env.example` -> `.env`:
```bash
GEMINI_API_KEY="your_api_key_here"
```

3. Run the complete server + client stack:
```bash
npm run dev
```
Navigate to `http://localhost:3000` to use the application!

## Running via Docker Compose

To deploy to a VPS such as GoClaw or Vercel/Railway, utilize the following `docker-compose.yml`:

```yaml
version: '3.8'

services:
  web:
    build: .
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - GEMINI_API_KEY=${GEMINI_API_KEY}
    restart: always
```

*Note: Since standard AI Studio output exports static files + Next.js-like node modules, make sure you configure your custom `Dockerfile` containing: Node 22, `npm install`, and `npm start` mapped to `ts-node` or compiled dist versions.*

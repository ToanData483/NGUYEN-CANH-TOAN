import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import multer from 'multer';
import fs from 'fs';
import { randomUUID } from 'crypto';
import { GoogleGenAI } from '@google/genai';

const uploadDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${randomUUID()}${ext}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 50 * 1024 * 1024 } });

// In-memory queue system (Simulation of Redis + RQ)
type JobStatus = 'pending' | 'processing' | 'completed' | 'failed';

interface Job {
  id: string;
  originalFileName: string;
  filePath: string;
  resultPath?: string;
  status: JobStatus;
  progress: number;
  totalTokens: number;
  translatedTokens: number;
  modelRate: number;
  modelId: string;
  vPrompt: string;
  error?: string;
  logs: string[];
}

const jobs = new Map<string, Job>();

// SSE clients map (jobId -> Response objects)
const clients = new Map<string, express.Response[]>();

function emitUpdate(jobId: string) {
  const job = jobs.get(jobId);
  if (!job) return;
  const targetClients = clients.get(jobId) || [];
  const data = JSON.stringify(job);
  targetClients.forEach((res) => {
    res.write(`data: ${data}\n\n`);
  });
}

function updateJob(jobId: string, updates: Partial<Job>) {
  const job = jobs.get(jobId);
  if (job) {
    Object.assign(job, updates);
    jobs.set(jobId, job);
    emitUpdate(jobId);
  }
}

// Ensure you use GEMINI_API_KEY from environment 
// (AI Studio injects this)
const ai = process.env.GEMINI_API_KEY ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }) : null;

async function processJob(jobId: string) {
  const job = jobs.get(jobId);
  if (!job) return;

  try {
    updateJob(jobId, { status: 'processing', logs: [...job.logs, 'Starting job processing...'] });

    if (!ai || process.env.GEMINI_API_KEY === 'MY_GEMINI_API_KEY') {
      throw new Error("Invalid or missing Gemini API Key. Please click the Settings (gear) icon in the AI Studio editor to configure your valid GEMINI_API_KEY secret.");
    }

    // Read the file as text for MVP (Since we can't easily parse EPUBs in node without heavy deps)
    updateJob(jobId, { logs: [...job.logs, 'Reading file context...'] });
    const content = fs.readFileSync(job.filePath, 'utf-8');
    
    // Naively chunk by paragraphs (double newlines)
    const paragraphs = content.split(/\n\n+/).filter(x => x.trim().length > 0);
    
    const outputLines: string[] = [];
    const promptInstructions = `
You are an expert bilingual book translator translating English to Vietnamese.
Output only the Vietnamese translation, nothing else. Do not add any introductory text.
Follow these specific instructions:
${job.vPrompt}
`;

    let completedParagraphs = 0;
    
    for (const paragraph of paragraphs) {
      updateJob(jobId, { logs: [...job.logs, `Translating chunk ${completedParagraphs + 1}/${paragraphs.length}...`] });
      
      const response = await ai.models.generateContent({
        model: job.modelId, // default or user chosen model
        contents: `${promptInstructions}\n\nText to translate:\n${paragraph}`,
        config: {
          temperature: 0.2, // Low temp for translation 
        }
      });
      
      const translation = response.text || '';
      outputLines.push(paragraph); // Add original english
      outputLines.push(translation); // Add vietnamese translation below
      
      completedParagraphs++;
      const progress = Math.round((completedParagraphs / paragraphs.length) * 100);
      updateJob(jobId, { progress });
      
      // Delay to avoid hitting rate limits too fast (simple MVP rate limiting)
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    
    const resultContent = outputLines.join('\n\n');
    const resultPath = path.join(uploadDir, `${jobId}_bilingual.txt`);
    fs.writeFileSync(resultPath, resultContent);
    
    updateJob(jobId, { 
      status: 'completed', 
      progress: 100, 
      resultPath,
      logs: [...job.logs, 'Job completed successfully!'] 
    });

  } catch (error: any) {
    console.error(`Job ${jobId} failed:`, error);
    
    let errorMessage = error.message || 'Unknown error occurred.';
    // Handle invalid API key explicitly
    if (errorMessage.includes('API key not valid') || errorMessage.includes('API_KEY_INVALID')) {
      errorMessage = 'Invalid or missing Gemini API Key. Please click the Settings (gear) icon in the AI Studio editor to configure your valid GEMINI_API_KEY secret.';
    }

    updateJob(jobId, { 
      status: 'failed', 
      error: errorMessage,
      logs: [...job.logs, `Error: ${errorMessage}`] 
    });
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  
  app.post('/api/upload', upload.single('file'), (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }
      
      const { modelId, vPrompt } = req.body;
      const jobId = randomUUID();
      
      const newJob: Job = {
        id: jobId,
        originalFileName: req.file.originalname,
        filePath: req.file.path,
        status: 'pending',
        progress: 0,
        totalTokens: 0, // Mocked for MVP
        translatedTokens: 0,
        modelRate: 0.0001, // Mocked 
        modelId: modelId || 'gemini-2.5-flash',
        vPrompt: vPrompt || 'Maintain formal tone, preserve entity names.',
        logs: ['Job uploaded and placed in queue.']
      };
      
      jobs.set(jobId, newJob);
      
      // Async process (Simulation of background worker)
      processJob(jobId);
      
      res.json({ jobId, message: 'Job queued successfully' });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/jobs/:jobId', (req, res) => {
    const job = jobs.get(req.params.jobId);
    if (!job) return res.status(404).json({ error: 'Job not found' });
    res.json(job);
  });

  app.get('/api/jobs/:jobId/stream', (req, res) => {
    const jobId = req.params.jobId;
    if (!jobs.has(jobId)) return res.status(404).end();
    
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    
    const clientList = clients.get(jobId) || [];
    clientList.push(res);
    clients.set(jobId, clientList);
    
    // Pre-send current state
    emitUpdate(jobId);
    
    req.on('close', () => {
      const list = clients.get(jobId) || [];
      clients.set(jobId, list.filter(c => c !== res));
    });
  });

  app.get('/api/jobs/:jobId/download', (req, res) => {
    const job = jobs.get(req.params.jobId);
    if (!job || !job.resultPath) return res.status(404).send('Not ready or found');
    res.download(job.resultPath, `bilingual_${job.originalFileName}`);
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();

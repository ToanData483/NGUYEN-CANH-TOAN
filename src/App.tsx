/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { UploadCloud, FileText, AlertCircle, Download, BookOpen, Settings2 } from 'lucide-react';
import { GoogleGenAI } from '@google/genai';

const ai = process.env.GEMINI_API_KEY ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }) : null;

export default function App() {
  const [file, setFile] = useState<File | null>(null);
  const [model, setModel] = useState('gemini-3-flash-preview');
  const [promptTone, setPromptTone] = useState('formal');
  const [jobStatus, setJobStatus] = useState<'idle' | 'uploading' | 'processing' | 'completed' | 'failed'>('idle');
  const [progress, setProgress] = useState(0);
  const [logs, setLogs] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [resultUrl, setResultUrl] = useState<string | null>(null);

  const estimatedCost = file ? (file.size / 1024) * 0.0001 : 0; // Extremely rough estimate
  
  const addLog = (msg: string) => setLogs(prev => [...prev, msg]);

  const handleUpload = async () => {
    if (!file) return;
    
    if (!ai || process.env.GEMINI_API_KEY === 'MY_GEMINI_API_KEY') {
      const err = 'Invalid or missing Gemini API Key. Please click the Settings (gear) icon in the AI Studio editor to configure your valid GEMINI_API_KEY secret.';
      setErrorMsg(err);
      setJobStatus('failed');
      addLog(`Error: ${err}`);
      return;
    }

    setJobStatus('processing');
    setErrorMsg('');
    setProgress(0);
    setLogs(['Reading file context locally...']);
    setResultUrl(null);

    let basePrompt = 'Translate this text to Vietnamese. Output ONLY the Vietnamese translation.\n';
    if (promptTone === 'formal') {
      basePrompt += 'Use formal, polite language (trang trọng, lịch sự). Maintain all original proper nouns and domain-specific terminology.\n';
    } else {
      basePrompt += 'Use casual, natural conversational language (thân mật, tự nhiên).\n';
    }

    try {
      const text = await file.text();
      const paragraphs = text.split(/\n\n+/).filter(x => x.trim().length > 0);
      const outputLines: string[] = [];
      
      let completed = 0;
      
      for (const paragraph of paragraphs) {
        addLog(`Translating chunk ${completed + 1}/${paragraphs.length}...`);
        
        const response = await ai.models.generateContent({
          model: model,
          contents: `${basePrompt}\n\nText to translate:\n${paragraph}`,
          config: {
            temperature: 0.2
          }
        });
        
        outputLines.push(paragraph);
        outputLines.push(response.text || '');
        
        completed++;
        setProgress(Math.round((completed / paragraphs.length) * 100));
        
        // Minor delay to prevent aggressive rate limiting locally
        await new Promise(r => setTimeout(r, 600));
      }
      
      const resultContent = outputLines.join('\n\n');
      const blob = new Blob([resultContent], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      
      setResultUrl(url);
      setJobStatus('completed');
      addLog('Job completed successfully!');
    } catch (e: any) {
      setJobStatus('failed');
      const msg = e.message || 'Unknown error occurred';
      setErrorMsg(msg);
      addLog(`Error: ${msg}`);
    }
  };

  const resetForm = () => {
    setFile(null);
    setJobStatus('idle');
    setProgress(0);
    setLogs([]);
    setResultUrl(null);
  };

  return (
    <div className="flex flex-col h-screen w-full bg-slate-50 font-sans text-slate-900 overflow-hidden">
      {/* Header */}
      <header className="flex items-center justify-between px-6 md:px-8 py-4 bg-white border-b border-slate-200 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-bold text-xl">B</div>
          <div>
            <h1 className="text-xl font-bold leading-tight">Bilingual Book Maker <span className="text-indigo-600">VI</span></h1>
            <p className="text-xs text-slate-500 uppercase tracking-wider font-semibold">EN &rarr; VI Translation Engine</p>
          </div>
        </div>
        <div className="hidden md:flex items-center gap-4">
          <div className="flex flex-col items-end">
            <span className="text-xs font-medium text-slate-400">System Status</span>
            <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-600">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Client Operational
            </span>
          </div>
          <div className="h-8 w-px bg-slate-200"></div>
          <button className="px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-md text-sm font-semibold transition-colors">Documentation</button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col md:flex-row gap-6 p-4 md:p-6 overflow-hidden">
        
        {/* Left Pane: Configuration */}
        <section className="w-full md:w-[400px] flex flex-col gap-5 overflow-y-auto pb-4 md:pb-0 pr-1 shrink-0">
          <Alert className="bg-white border-slate-200 text-slate-600 mt-1 shrink-0">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle className="text-slate-900 font-bold">Environment Notice</AlertTitle>
            <AlertDescription className="text-xs mt-1">
              This demo runs locally in your browser using <code>@google/genai</code> instead of Python due to sandbox constraints. It accepts `.txt` or `.md` files to simulate the text translation pipeline.
            </AlertDescription>
          </Alert>

          {/* Upload Box */}
          <div className="space-y-1 shrink-0">
            <label 
              className={`bg-white rounded-xl border-2 border-dashed p-8 flex flex-col items-center justify-center text-center gap-3 transition-colors cursor-pointer group ${file ? 'border-indigo-400 bg-indigo-50/30' : 'border-slate-300 hover:border-indigo-400'} ${jobStatus !== 'idle' ? 'pointer-events-none opacity-50' : ''}`}
            >
              <div className="w-12 h-12 rounded-full bg-indigo-50 flex items-center justify-center group-hover:scale-110 transition-transform">
                {file ? <FileText className="w-6 h-6 text-indigo-600" /> : <UploadCloud className="w-6 h-6 text-indigo-600" />}
              </div>
              <div>
                <p className="text-sm font-bold text-slate-800">
                  {file ? file.name : 'Upload Manuscript'}
                </p>
                {!file && <p className="text-xs text-slate-500 mt-1">TXT, MD (Max 50MB)</p>}
              </div>
              <input 
                type="file" 
                className="hidden" 
                accept=".txt,.md" 
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                disabled={jobStatus !== 'idle'}
              />
            </label>
          </div>

          {/* Settings Form */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col gap-5 shadow-sm shrink-0">
            <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest leading-none">Translation Settings</h2>
            
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-800">AI Model Engine</Label>
              <RadioGroup defaultValue={model} onValueChange={setModel} disabled={jobStatus !== 'idle'} className="gap-2">
                <div className="flex items-center space-x-2 bg-slate-50 border border-slate-100 p-2.5 rounded-lg">
                  <RadioGroupItem value="gemini-3-flash-preview" id="m1" />
                  <Label htmlFor="m1" className="font-medium text-slate-700 flex-1 grid grid-cols-[1fr_auto] items-center text-sm cursor-pointer">
                    Gemini 3 Flash <Badge variant="secondary" className="text-[10px] ml-1 bg-white border border-slate-200 shadow-sm text-slate-600">Economy</Badge>
                  </Label>
                </div>
                <div className="flex items-center space-x-2 bg-slate-50 border border-slate-100 p-2.5 rounded-lg">
                  <RadioGroupItem value="gemini-3.1-pro-preview" id="m2" />
                  <Label htmlFor="m2" className="font-medium text-slate-700 flex-1 grid grid-cols-[1fr_auto] items-center text-sm cursor-pointer">
                    Gemini 3.1 Pro <Badge variant="outline" className="text-[10px] ml-1 border-indigo-200 text-indigo-700 bg-indigo-50">Optimal Quality</Badge>
                  </Label>
                </div>
              </RadioGroup>
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-800">Vietnamese Tone</Label>
              <Tabs value={promptTone} onValueChange={setPromptTone}>
                <TabsList className="w-full grid grid-cols-2 bg-slate-100 p-1 rounded-lg h-9">
                  <TabsTrigger value="formal" disabled={jobStatus !== 'idle'} className="text-xs font-bold py-1.5 data-[state=active]:bg-white data-[state=active]:shadow-sm rounded-md">Formal (Trang trọng)</TabsTrigger>
                  <TabsTrigger value="casual" disabled={jobStatus !== 'idle'} className="text-xs font-medium py-1.5 text-slate-500 data-[state=active]:bg-white data-[state=active]:shadow-sm rounded-md">Informal (Thân mật)</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            {jobStatus === 'completed' ? (
              <div className="flex flex-col gap-2 mt-2">
                <button className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold text-sm transition-all" onClick={resetForm}>
                  New Translation
                </button>
                {resultUrl && (
                  <a href={resultUrl} download={`bilingual_${file?.name || 'result'}`} className="w-full py-2.5 flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-sm shadow-lg shadow-emerald-200 transition-all">
                    <Download className="w-4 h-4" /> Download Bilingual Text
                  </a>
                )}
              </div>
            ) : (
              <button 
                className="w-full py-3 mt-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-bold text-sm shadow-lg shadow-indigo-200 transition-all disabled:opacity-50 disabled:cursor-not-allowed" 
                onClick={handleUpload} 
                disabled={!file || jobStatus === 'processing' || jobStatus === 'uploading'}
              >
                {jobStatus === 'processing' || jobStatus === 'uploading' ? 'Processing...' : 'Start Bilingual Processing'}
              </button>
            )}
          </div>
        </section>

        {/* Right Pane: Jobs & Monitoring */}
        <section className="flex-1 flex flex-col gap-5 overflow-hidden">
          {/* Cost Estimation Banner */}
          <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-indigo-600/10 rounded-full flex items-center justify-center">
                <span className="text-indigo-600 font-bold text-sm">$</span>
              </div>
              <div>
                <p className="text-sm font-bold text-indigo-900 italic">Cost Estimator</p>
                <p className="text-xs text-indigo-700">Calculated based on {file ? (file.size).toLocaleString() : 0} bytes.</p>
              </div>
            </div>
            <div className="text-right">
              <span className="text-xl font-black text-indigo-900">${file ? estimatedCost.toFixed(4) : '0.00'}</span>
              <span className="text-[10px] block text-indigo-400 font-bold uppercase tracking-tighter">Estimated total</span>
            </div>
          </div>

          {/* Active Jobs List */}
          <div className="bg-white rounded-xl border border-slate-200 flex flex-col flex-1 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Active Jobs</h3>
              {jobStatus !== 'idle' && (
                <span className="px-2 py-0.5 bg-indigo-100 text-indigo-700 text-[10px] font-bold rounded-full flex items-center gap-1">
                  {jobStatus === 'completed' && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 block"></span>}
                  {jobStatus === 'processing' && <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 block animate-pulse"></span>}
                  {jobStatus === 'failed' && <span className="w-1.5 h-1.5 rounded-full bg-red-500 block"></span>}
                  {jobStatus === 'processing' && 'Processing'}
                  {jobStatus === 'completed' && 'Completed'}
                  {jobStatus === 'failed' && 'Failed'}
                </span>
              )}
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/30">
              
              {jobStatus === 'idle' ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-400">
                  <p className="text-sm">No active jobs.</p>
                </div>
              ) : (
                <div className={`p-4 rounded-xl border flex flex-col gap-3 ${jobStatus === 'completed' ? 'border-emerald-200 bg-emerald-50/30' : jobStatus === 'failed' ? 'border-red-200 bg-red-50/30' : 'border-indigo-200 bg-indigo-50/30'}`}>
                  <div className="flex justify-between items-start">
                    <div className="flex gap-3">
                      <div className="w-10 h-12 bg-white border border-slate-200 rounded flex items-center justify-center font-bold text-xs shadow-sm text-slate-500 uppercase">
                        {file?.name.split('.').pop() || 'TXT'}
                      </div>
                      <div>
                        <p className="text-sm font-bold truncate max-w-[200px] md:max-w-xs">{file?.name || 'document.txt'}</p>
                        <p className="text-[10px] text-slate-500 font-semibold mt-0.5 capitalize">{model} • {promptTone}</p>
                      </div>
                    </div>
                    <span className={`text-xs font-bold ${jobStatus === 'completed' ? 'text-emerald-600' : jobStatus === 'failed' ? 'text-red-600' : 'text-indigo-600'}`}>{progress}%</span>
                  </div>
                  
                  <div className="w-full h-2 bg-white/50 rounded-full overflow-hidden border border-slate-200/50">
                    <div className={`h-full ${jobStatus === 'completed' ? 'bg-emerald-600' : jobStatus === 'failed' ? 'bg-red-500' : 'bg-indigo-600'} transition-all duration-500`} style={{ width: `${progress}%` }}></div>
                  </div>
                  
                  <div className="flex justify-between items-center mt-1">
                    <span className="text-[10px] font-mono text-slate-500">
                      {errorMsg ? (
                        <span className="text-red-500 max-w-[250px] inline-block">{errorMsg}</span>
                      ) : (
                        <span className="truncate max-w-[250px] inline-block">{logs[logs.length - 1] || 'Initializing...'}</span>
                      )}
                    </span>
                    {jobStatus === 'completed' && resultUrl && (
                      <a href={resultUrl} download={`bilingual_${file?.name}`} className="flex items-center gap-1 px-3 py-1 bg-emerald-600 hover:bg-emerald-700 transition-colors text-white rounded text-xs font-bold shadow-md shadow-emerald-200">
                        <Download className="w-3 h-3" /> Download
                      </a>
                    )}
                  </div>

                  {/* Log console inner container */}
                  {(jobStatus === 'processing' || jobStatus === 'failed' || jobStatus === 'completed') && (
                    <div className="mt-2 bg-slate-900 rounded border border-slate-800 p-2.5 h-32 overflow-y-auto font-mono text-[10px] text-emerald-400 flex flex-col-reverse shadow-inner">
                      <div>
                        {logs.map((log, i) => (
                          <div key={i} className="mb-0.5"><span className="text-slate-500 mr-1">{'>'}</span>{log}</div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

            </div>
          </div>
        </section>
      </main>

      {/* Footer Bar */}
      <footer className="px-6 md:px-8 py-3 bg-slate-900 text-slate-400 flex flex-col md:flex-row items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center justify-center gap-4 md:gap-6 text-[10px] font-semibold uppercase tracking-widest">
          <span className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-slate-600"></span> MIT License</span>
          <span className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-slate-600"></span> Rate Limit: Local Execution</span>
        </div>
        <div className="text-[10px] font-medium text-center md:text-right">
          <span className="text-red-400 font-bold mr-2 uppercase tracking-tighter">Copyright Warning:</span> Ensure you own the rights or the book is in the Public Domain.
        </div>
      </footer>
    </div>
  );
}



import React, { useState, useRef } from 'react';
import { transcribeSleepTalk, reconstructDream } from '../services/geminiService.ts';
import { DreamRecord } from '../types.ts';

interface Props {
  isMember?: boolean;
  onSaveDream: (dream: DreamRecord) => void;
}

const SleepRecorder: React.FC<Props> = ({ isMember = false, onSaveDream }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isManual, setIsManual] = useState(false);
  const [manualText, setManualText] = useState('');
  const [transcription, setTranscription] = useState<string | null>(null);
  const [dreamImage, setDreamImage] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const animationRef = useRef<number | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);

  const getSupportedMimeType = () => {
    const types = ['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/wav'];
    for (const type of types) {
      if (MediaRecorder.isTypeSupported(type)) return type;
    }
    return 'audio/webm'; // fallback
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioContextClass = (window as any).AudioContext || (window as any).webkitAudioContext;
      const audioContext = new AudioContextClass({ sampleRate: 16000 });
      const source = audioContext.createMediaStreamSource(stream);
      
      analyserRef.current = audioContext.createAnalyser();
      analyserRef.current.fftSize = 64;
      source.connect(analyserRef.current);

      const mimeType = getSupportedMimeType();
      mediaRecorderRef.current = new MediaRecorder(stream, { mimeType });
      audioChunksRef.current = [];

      mediaRecorderRef.current.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };
      
      mediaRecorderRef.current.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        handleTranscription(audioBlob, mimeType);
      };

      const updateLevel = () => {
        if (!analyserRef.current) return;
        const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteFrequencyData(dataArray);
        const average = dataArray.reduce((a, b) => a + b) / dataArray.length;
        setAudioLevel(prev => (prev * 0.8) + (average * 0.2));
        animationRef.current = requestAnimationFrame(updateLevel);
      };
      
      mediaRecorderRef.current.start();
      updateLevel();
      setIsRecording(true);
      setTranscription(null);
      setDreamImage(null);
    } catch (err) {
      console.error(err);
      alert("无法启动麦克风，请检查权限。");
      setIsManual(true);
    }
  };

  const stopRecording = () => {
    if (animationRef.current) cancelAnimationFrame(animationRef.current);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
    setAudioLevel(0);
  };

  const handleTranscription = async (blob: Blob, mimeType: string) => {
    setIsProcessing(true);
    try {
      const reader = new FileReader();
      reader.readAsDataURL(blob);
      reader.onloadend = async () => {
        const base64Audio = (reader.result as string).split(',')[1];
        const text = await transcribeSleepTalk(base64Audio, mimeType);
        setTranscription(text || "未检测到清晰语音。");
      };
    } catch (err) {
      console.error(err);
      setTranscription("解析出错了。");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReconstruct = async () => {
    const textToUse = isManual ? manualText : transcription;
    if (!textToUse || textToUse.length < 2 || textToUse === "未检测到清晰语音。") {
      alert("请多提供一些梦话内容，让 Luna 更有灵感～");
      return;
    }
    
    setIsProcessing(true);
    try {
      const img = await reconstructDream(textToUse);
      if (!img) throw new Error("Image gen failed");
      
      setDreamImage(img);
      onSaveDream({
        id: Date.now().toString(),
        date: new Date().toLocaleString(),
        text: textToUse,
        imageUrl: img
      });
      
      if (isManual) {
        setManualText('');
      }
    } catch (err) {
      console.error(err);
      alert("梦境构筑失败，请重试...");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="sketch-border p-8 bg-white space-y-6 relative overflow-hidden">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-2xl font-hand text-slate-800">梦境回响</h3>
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">AI 梦话转录与撰写</p>
        </div>
        <button 
          onClick={() => { 
            setIsManual(!isManual); 
            setTranscription(null); 
            setDreamImage(null); 
          }}
          className="text-[10px] font-black underline decoration-pink-300 text-slate-400 uppercase tracking-tighter"
        >
          {isManual ? '切换录音模式' : '切换撰写模式'}
        </button>
      </div>

      {!isManual ? (
        <div className="flex items-center gap-6">
          <button
            onClick={isRecording ? stopRecording : startRecording}
            disabled={isProcessing}
            className={`w-20 h-20 sketch-border flex items-center justify-center text-3xl transition-all ${
              isRecording ? 'bg-[#FFB7C5] text-white' : 'bg-white text-slate-400'
            } ${isProcessing ? 'opacity-50' : ''}`}
          >
            {isProcessing ? '⌛' : (isRecording ? '⏹' : '🎤')}
          </button>
          
          <div className="flex-1 space-y-2">
            <div className="h-3 w-full bg-slate-100 sketch-border overflow-hidden p-0.5">
              <div 
                className="h-full bg-[#FFB7C5] transition-all duration-100"
                style={{ width: `${Math.min(100, audioLevel * 2)}%` }}
              />
            </div>
            <p className="text-[10px] font-bold text-slate-400 uppercase">
              {isRecording ? '正在监听梦境...' : (isProcessing ? 'AI 正在分析...' : '点击录制你的梦话')}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <textarea 
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
            placeholder="昨晚梦见了什么？写下你的梦话..."
            className="w-full h-24 p-4 sketch-border bg-slate-50 font-hand text-slate-600 outline-none resize-none"
          />
          {manualText.length >= 2 && (
            <button 
              onClick={handleReconstruct}
              disabled={isProcessing}
              className="w-full py-4 bg-indigo-50 text-indigo-600 sketch-border font-hand text-lg active:scale-95 transition-all"
            >
              {isProcessing ? '正在构筑梦境画作...' : '✨ 记录并生成 AI 梦境图'}
            </button>
          )}
        </div>
      )}

      {transcription && !isManual && (
        <div className="bg-pink-50/50 p-6 sketch-border animate-in fade-in slide-in-from-top-2">
          <p className="text-slate-700 italic text-sm leading-relaxed font-hand">"{transcription}"</p>
          {isMember && transcription !== "未检测到清晰语音。" && !dreamImage && (
            <button 
              onClick={handleReconstruct}
              disabled={isProcessing}
              className="mt-6 w-full py-4 bg-[#FFB7C5] text-white sketch-border font-hand text-lg hover:bg-pink-400 transition-all"
            >
              ✨ 构筑此段梦境幻象
            </button>
          )}
        </div>
      )}

      {dreamImage && (
        <div className="space-y-4 animate-in zoom-in-95">
          <div className="sketch-border overflow-hidden bg-white p-2">
            <img src={dreamImage} alt="Dream" className="w-full aspect-square object-cover sketch-border" />
          </div>
        </div>
      )}
    </div>
  );
};

export default SleepRecorder;

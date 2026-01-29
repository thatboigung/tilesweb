import { useState, useMemo, useEffect, useRef } from "react";
import { analyze } from "web-audio-beat-detector";
import { FileUpload } from "@/components/FileUpload";
import { BeatVisualizer } from "@/components/BeatVisualizer";
import { AnalysisHistory } from "@/components/AnalysisHistory";
import { AudioPlayer } from "@/components/AudioPlayer";
import { PitchLanes } from "@/components/PitchLanes";
import { useCreateAnalysis } from "@/hooks/use-analyses";
import { motion } from "framer-motion";
import { Mic, Waves, Info, Music2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { PitchDetector } from "pitchy";

export default function Home() {
  const [audioBuffer, setAudioBuffer] = useState<AudioBuffer | null>(null);
  const [bpm, setBpm] = useState<number | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [pitchData, setPitchData] = useState<{ frequency: number; note: string; clarity: number } | null>(null);
  const { toast } = useToast();
  const createAnalysis = useCreateAnalysis();

  const analyserRef = useRef<AnalyserNode | null>(null);
  const requestRef = useRef<number>();

  // Memoize audio context to prevent recreation
  const audioContext = useMemo(() => new (window.AudioContext || (window as any).webkitAudioContext)(), []);

  const noteNames = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const getNoteName = (frequency: number) => {
    if (frequency <= 0) return "-";
    const midi = Math.round(12 * Math.log2(frequency / 440) + 69);
    const name = noteNames[midi % 12];
    const octave = Math.floor(midi / 12) - 1;
    return `${name}${octave}`;
  };

  useEffect(() => {
    if (!isPlaying || !audioContext || !analyserRef.current) {
      setPitchData(null);
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
      return;
    }

    const detector = PitchDetector.forFloat32Array(analyserRef.current.fftSize);
    const input = new Float32Array(detector.inputLength);
    const sampleRate = audioContext.sampleRate;

    const updatePitch = () => {
      if (analyserRef.current) {
        analyserRef.current.getFloatTimeDomainData(input);
        const [pitch, clarity] = detector.findPitch(input, sampleRate);
        
        if (clarity > 0.8 && pitch > 0) {
          setPitchData({
            frequency: pitch,
            note: getNoteName(pitch),
            clarity
          });
        }
      }
      requestRef.current = requestAnimationFrame(updatePitch);
    };

    requestRef.current = requestAnimationFrame(updatePitch);
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [isPlaying, audioContext]);

  const handleFileSelected = async (file: File) => {
    setIsAnalyzing(true);
    setBpm(null);
    setAudioBuffer(null);
    setIsPlaying(false);
    setPitchData(null);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const decodedBuffer = await audioContext.decodeAudioData(arrayBuffer);
      setAudioBuffer(decodedBuffer);

      // Analyze BPM
      const tempo = await analyze(decodedBuffer);
      setBpm(tempo);

      // Save to history
      createAnalysis.mutate({
        fileName: file.name,
        bpm: tempo.toString(),
      });
      
      toast({
        title: "Analysis Complete",
        description: `Detected ${Math.round(tempo)} BPM`,
        className: "bg-primary text-background border-none",
      });
    } catch (err) {
      console.error("Analysis failed:", err);
      toast({
        variant: "destructive",
        title: "Analysis Failed",
        description: "Could not detect beat. Try a clearer audio file.",
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="min-h-screen pb-20 px-4 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="pt-12 pb-16 text-center max-w-4xl mx-auto">
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.6 }}
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 border border-accent/20 text-accent text-xs font-mono uppercase tracking-widest mb-6">
            <Mic className="w-3 h-3" />
            <span>Real-time Pitch & Tempo Analysis</span>
          </div>
          
          <h1 className="text-5xl md:text-7xl mb-6 relative inline-block glitch-text" data-text="BEAT DETECTOR">
            BEAT DETECTOR
          </h1>
          
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Advanced client-side tempo and pitch extraction. Upload a track to see musical notes mapped to gameplay lanes.
          </p>
        </motion.div>
      </header>

      <main className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12">
        {/* Left Column: Input & Visualization */}
        <div className="lg:col-span-8 space-y-12">
          
          <section>
            <FileUpload onFileSelected={handleFileSelected} isAnalyzing={isAnalyzing} />
            
            {audioBuffer && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="mt-8 space-y-8"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-display text-primary flex items-center gap-2">
                    <Waves className="w-5 h-5" />
                    Visualizer
                  </h2>
                  <div className="flex gap-2">
                    {bpm && (
                      <span className="text-xs font-mono text-muted-foreground bg-secondary/10 px-2 py-1 rounded text-secondary">
                        SYNC ACTIVE
                      </span>
                    )}
                    {pitchData && (
                      <span className="text-xs font-mono text-muted-foreground bg-primary/10 px-2 py-1 rounded text-primary">
                        PITCH DETECTED
                      </span>
                    )}
                  </div>
                </div>
                
                <BeatVisualizer bpm={bpm} isPlaying={isPlaying} />

                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Music2 className="w-4 h-4" />
                    <span className="text-sm font-semibold uppercase tracking-wider">Musical Lanes</span>
                  </div>
                  <PitchLanes frequency={pitchData?.frequency || 0} note={pitchData?.note || ""} />
                </div>
                
                <AudioPlayer 
                  audioBuffer={audioBuffer} 
                  audioContext={audioContext} 
                  onPlayStateChange={setIsPlaying}
                  onAnalyserCreated={(node) => analyserRef.current = node}
                />
              </motion.div>
            )}
          </section>
        </div>

        {/* Right Column: Info & History */}
        <div className="lg:col-span-4 space-y-8">
          <motion.div
            initial={{ x: 20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="rounded-2xl bg-card border border-border p-6 shadow-xl"
          >
            <div className="flex items-center gap-2 mb-4 text-primary">
              <Info className="w-5 h-5" />
              <h3 className="font-bold font-display tracking-wide">PITCH & LANES</h3>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed mb-4">
              We now map frequencies to four musical lanes, simulating a rhythm game environment.
            </p>
            <div className="space-y-3">
              <div className="flex justify-between text-xs font-mono border-b border-border pb-1">
                <span>Lane 1 (Bass)</span>
                <span className="text-primary">&lt; 150Hz</span>
              </div>
              <div className="flex justify-between text-xs font-mono border-b border-border pb-1">
                <span>Lane 2 (Mid-Low)</span>
                <span className="text-primary">150-400Hz</span>
              </div>
              <div className="flex justify-between text-xs font-mono border-b border-border pb-1">
                <span>Lane 3 (Mid-High)</span>
                <span className="text-primary">400-800Hz</span>
              </div>
              <div className="flex justify-between text-xs font-mono border-b border-border pb-1">
                <span>Lane 4 (Treble)</span>
                <span className="text-primary">&gt; 800Hz</span>
              </div>
            </div>
          </motion.div>

          <motion.div
             initial={{ x: 20, opacity: 0 }}
             animate={{ x: 0, opacity: 1 }}
             transition={{ delay: 0.4 }}
          >
            <AnalysisHistory />
          </motion.div>
        </div>
      </main>
    </div>
  );
}

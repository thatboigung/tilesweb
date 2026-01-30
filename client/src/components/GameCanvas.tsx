import { useEffect, useRef, useState } from "react";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";

interface Tile {
  id: number;
  lane: number;
  y: number;
  speed: number;
}

interface GameCanvasProps {
  frequency: number;
  isPlaying: boolean;
  sensitivity: number;
  complexity: number; // 0.1 to 0.3 (100ms to 300ms)
}

export function GameCanvas({ frequency, isPlaying, sensitivity, complexity }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tilesRef = useRef<Tile[]>([]);
  const lastWindowTimeRef = useRef<number>(0);
  const pitchBufferRef = useRef<number[]>([]);
  const nextTileIdRef = useRef<number>(0);

  const getLaneFromPitch = (freq: number) => {
    if (freq < 250) return 0;
    if (freq < 450) return 1;
    if (freq < 700) return 2;
    return 3;
  };

  useEffect(() => {
    if (!isPlaying) {
      tilesRef.current = [];
      pitchBufferRef.current = [];
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId: number;

    const update = () => {
      const now = performance.now();
      const windowSize = complexity * 1000;

      // Add current frequency to buffer if it's valid
      if (frequency > 0) {
        pitchBufferRef.current.push(frequency);
      }

      // Process sampling window
      if (now - lastWindowTimeRef.current >= windowSize) {
        if (pitchBufferRef.current.length > 0) {
          const avgFreq = pitchBufferRef.current.reduce((a, b) => a + b, 0) / pitchBufferRef.current.length;
          
          // Only spawn if above sensitivity threshold (simplified here)
          if (avgFreq > 0) {
            const lane = getLaneFromPitch(avgFreq);
            tilesRef.current.push({
              id: nextTileIdRef.current++,
              lane,
              y: 0,
              speed: 5,
            });
          }
          pitchBufferRef.current = [];
        }
        lastWindowTimeRef.current = now;
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Draw lanes
      ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
      ctx.lineWidth = 2;
      const laneWidth = canvas.width / 4;
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(i * laneWidth, 0);
        ctx.lineTo(i * laneWidth, canvas.height);
        ctx.stroke();
      }

      // Update and draw tiles
      ctx.fillStyle = "rgba(0, 255, 200, 0.8)";
      const tileWidth = laneWidth - 20;
      const tileHeight = 25; // Fixed height
      const gap = 5;

      tilesRef.current = tilesRef.current.filter((tile) => {
        tile.y += tile.speed;
        
        ctx.shadowBlur = 15;
        ctx.shadowColor = "rgba(0, 255, 200, 0.5)";
        ctx.fillRect(
          tile.lane * laneWidth + 10,
          tile.y,
          tileWidth,
          tileHeight - gap // Create visual gap
        );
        ctx.shadowBlur = 0;

        return tile.y < canvas.height;
      });

      animationFrameId = requestAnimationFrame(update);
    };

    update();

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [isPlaying, frequency, sensitivity, complexity]);

  return (
    <div className="space-y-4">
      <div className="relative w-full h-[400px] bg-black/60 rounded-xl overflow-hidden border border-border/50">
        <canvas
          ref={canvasRef}
          width={600}
          height={400}
          className="w-full h-full"
        />
        
        {/* Lane Labels */}
        <div className="absolute bottom-2 inset-x-0 grid grid-cols-4 text-center pointer-events-none">
          <span className="text-[10px] font-mono opacity-30">BASS</span>
          <span className="text-[10px] font-mono opacity-30">MID-L</span>
          <span className="text-[10px] font-mono opacity-30">MID-H</span>
          <span className="text-[10px] font-mono opacity-30">HIGH</span>
        </div>
      </div>
    </div>
  );
}
